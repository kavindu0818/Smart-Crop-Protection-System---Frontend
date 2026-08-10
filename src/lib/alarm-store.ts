/**
 * alarm-store.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Centralised state for:
 *  1. Active alerts – backend detections that are ≤ 5 min old and survive page
 *     refresh / navigation (stored in sessionStorage).
 *  2. Alarm settings – user's alarm preferences (localStorage).
 *  3. Alarm playback – 5 unique synthesised tones via Web Audio API.
 */

import type { Detection } from "./api";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AlarmSettings {
  enabled: boolean;
  soundIndex: number;  // 0-4
  volume: number;      // 0.0 – 1.0
}

export interface ActiveAlert {
  detection: Detection;
  receivedAt: number; // Date.now() when WebSocket pushed it
  dismissed: boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const ALERT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const STORAGE_KEY_ALERTS = "cropguard_active_alerts_v1";
const STORAGE_KEY_ALARM = "cropguard_alarm_settings_v1";

// ─── Alarm Settings ───────────────────────────────────────────────────────────

const defaultAlarmSettings: AlarmSettings = {
  enabled: true,
  soundIndex: 0,
  volume: 0.7,
};

export function loadAlarmSettings(): AlarmSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ALARM);
    if (raw) return { ...defaultAlarmSettings, ...JSON.parse(raw) };
  } catch {}
  return { ...defaultAlarmSettings };
}

export function saveAlarmSettings(s: AlarmSettings) {
  try {
    localStorage.setItem(STORAGE_KEY_ALARM, JSON.stringify(s));
  } catch {}
}

// ─── Active Alerts (sessionStorage so they survive page refresh) ──────────────

function loadRawAlerts(): ActiveAlert[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY_ALERTS);
    if (raw) return JSON.parse(raw) as ActiveAlert[];
  } catch {}
  return [];
}

function persistRawAlerts(alerts: ActiveAlert[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY_ALERTS, JSON.stringify(alerts));
  } catch {}
}

function pruneExpired(alerts: ActiveAlert[]): ActiveAlert[] {
  const cutoff = Date.now() - ALERT_TTL_MS;
  return alerts.filter((a) => a.receivedAt >= cutoff);
}

// ─── In-memory store ──────────────────────────────────────────────────────────

let _alerts: ActiveAlert[] = pruneExpired(loadRawAlerts());
let _settings: AlarmSettings = loadAlarmSettings();
let _isAlarmPlaying = false;
let _alarmIntervalId: ReturnType<typeof setInterval> | null = null;
let _alarmTimeoutId: ReturnType<typeof setTimeout> | null = null;

const _listeners = new Set<() => void>();

function emit() {
  _listeners.forEach((l) => l());
}

export const alarmStore = {
  subscribe(cb: () => void): () => void {
    _listeners.add(cb);
    return () => _listeners.delete(cb);
  },

  /**
   * Pure snapshot — MUST NOT mutate state. Safe to call inside useSyncExternalStore.
   */
  getAlerts(): ActiveAlert[] {
    return _alerts;
  },

  getSettings(): AlarmSettings {
    return _settings;
  },

  isAlarmPlaying(): boolean {
    return _isAlarmPlaying;
  },

  addAlert(detection: Detection): boolean {
    // Deduplicate by detection id
    if (_alerts.some((a) => a.detection.id === detection.id)) return false;
    _alerts = [{ detection, receivedAt: Date.now(), dismissed: false }, ..._alerts];
    persistRawAlerts(_alerts);
    emit();
    return true; // true = newly added
  },

  dismissAlert(id: string) {
    _alerts = _alerts.map((a) =>
      a.detection.id === id ? { ...a, dismissed: true } : a,
    );
    persistRawAlerts(_alerts);
    // If no active alerts remain visible, stop alarm loop as well
    const remaining = _alerts.filter((a) => !a.dismissed && Date.now() - a.receivedAt < ALERT_TTL_MS);
    if (remaining.length === 0) {
      this.stopAlarm();
    } else {
      emit();
    }
  },

  clearExpiredAlerts() {
    const before = _alerts.length;
    _alerts = pruneExpired(_alerts);
    if (_alerts.length !== before) {
      persistRawAlerts(_alerts);
      const remaining = _alerts.filter((a) => !a.dismissed);
      if (remaining.length === 0 && _isAlarmPlaying) {
        this.stopAlarm();
      } else {
        emit();
      }
    }
  },

  updateSettings(s: Partial<AlarmSettings>) {
    _settings = { ..._settings, ...s };
    saveAlarmSettings(_settings);
    if (!_settings.enabled && _isAlarmPlaying) {
      this.stopAlarm();
    }
    emit();
  },

  /**
   * Start 5-minute continuous alarm loop when animal is detected
   */
  startAlarm() {
    if (!_settings.enabled) return;

    // Stop any existing loop first
    this.stopAlarm();

    _isAlarmPlaying = true;
    emit();

    // Play immediately
    playAlarmSound(_settings.soundIndex, _settings.volume);

    // Repeat every 3 seconds for continuous playback
    _alarmIntervalId = setInterval(() => {
      if (_isAlarmPlaying && _settings.enabled) {
        playAlarmSound(_settings.soundIndex, _settings.volume);
      }
    }, 3000);

    // Auto stop after 5 minutes (300,000 ms)
    _alarmTimeoutId = setTimeout(() => {
      this.stopAlarm();
    }, 5 * 60 * 1000);
  },

  /**
   * Manually stop the continuous alarm loop
   */
  stopAlarm() {
    if (_alarmIntervalId) {
      clearInterval(_alarmIntervalId);
      _alarmIntervalId = null;
    }
    if (_alarmTimeoutId) {
      clearTimeout(_alarmTimeoutId);
      _alarmTimeoutId = null;
    }
    if (_isAlarmPlaying) {
      _isAlarmPlaying = false;
      emit();
    }
  },
};

// ─── Alarm Sound Engine (Web Audio API, no external files) ────────────────────

export const ALARM_SOUNDS = [
  { label: "Urgent Siren", id: "siren" },
  { label: "Alert Beep", id: "beep" },
  { label: "Warning Pulse", id: "pulse" },
  { label: "Klaxon", id: "klaxon" },
  { label: "Emergency Tone", id: "emergency" },
] as const;

let _audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!_audioCtx || _audioCtx.state === "closed") {
    _audioCtx = new AudioContext();
  }
  return _audioCtx;
}

function playNote(
  ctx: AudioContext,
  frequency: number,
  startTime: number,
  duration: number,
  volume: number,
  type: OscillatorType = "square",
  attackTime = 0.01,
  releaseTime = 0.05,
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + attackTime);
  gain.gain.setValueAtTime(volume, startTime + duration - releaseTime);
  gain.gain.linearRampToValueAtTime(0, startTime + duration);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

function sweepFreq(
  ctx: AudioContext,
  from: number,
  to: number,
  startTime: number,
  duration: number,
  volume: number,
  type: OscillatorType = "sawtooth",
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.setValueAtTime(from, startTime);
  osc.frequency.linearRampToValueAtTime(to, startTime + duration);
  gain.gain.setValueAtTime(0, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
  gain.gain.setValueAtTime(volume, startTime + duration - 0.04);
  gain.gain.linearRampToValueAtTime(0, startTime + duration);
  osc.start(startTime);
  osc.stop(startTime + duration);
}

export function playAlarmSound(soundIndex: number, volume: number = 0.7) {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    const v = Math.min(1, Math.max(0, volume));

    switch (soundIndex) {
      case 0: {
        // Urgent Siren – sweeping hi-lo repeated
        for (let i = 0; i < 3; i++) {
          sweepFreq(ctx, 880, 440, now + i * 0.5, 0.45, v, "sawtooth");
          sweepFreq(ctx, 440, 880, now + i * 0.5 + 0.45, 0.45, v, "sawtooth");
        }
        break;
      }
      case 1: {
        // Alert Beep – rapid high beeps
        for (let i = 0; i < 5; i++) {
          playNote(ctx, 1400, now + i * 0.18, 0.12, v, "square");
        }
        break;
      }
      case 2: {
        // Warning Pulse – slow pulsing mid tone
        for (let i = 0; i < 4; i++) {
          playNote(ctx, 660, now + i * 0.35, 0.25, v, "triangle", 0.02, 0.08);
        }
        break;
      }
      case 3: {
        // Klaxon – classic aa-oo-ga descending
        const klaxon = [980, 820, 650];
        klaxon.forEach((f, i) => {
          playNote(ctx, f, now + i * 0.22, 0.18, v, "sawtooth");
        });
        // Repeat
        klaxon.forEach((f, i) => {
          playNote(ctx, f, now + 0.66 + i * 0.22, 0.18, v, "sawtooth");
        });
        break;
      }
      case 4: {
        // Emergency Tone – two-tone alternating burst
        for (let i = 0; i < 6; i++) {
          const freq = i % 2 === 0 ? 1200 : 900;
          playNote(ctx, freq, now + i * 0.14, 0.12, v, "square", 0.005, 0.02);
        }
        break;
      }
    }
  } catch (err) {
    console.error("Alarm playback error:", err);
  }
}
