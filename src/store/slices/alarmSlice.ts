import { createSlice, type PayloadAction, type Dispatch } from "@reduxjs/toolkit";
import { type Detection, resolveZoneName } from "@/lib/api";

export interface AlarmSettings {
  enabled: boolean;
  soundIndex: number; // 0-4 (global default)
  volume: number; // 0.0 – 1.0
  animalSounds?: Record<string, number>; // per-animal sound overrides (animalClass → soundIndex)
}

export interface ActiveAlert {
  detection: Detection;
  receivedAt: number; // Date.now() when WebSocket pushed it
  dismissed: boolean;
}

export interface AlarmState {
  alerts: ActiveAlert[];
  settings: AlarmSettings;
  isAlarmPlaying: boolean;
}

const ALERT_TTL_MS = 5 * 60 * 1000; // 5 minutes
const STORAGE_KEY_ALERTS = "cropguard_active_alerts_v1";
const STORAGE_KEY_ALARM = "cropguard_alarm_settings_v1";

const defaultAlarmSettings: AlarmSettings = {
  enabled: true,
  soundIndex: 0,
  volume: 0.7,
};

function loadAlarmSettings(): AlarmSettings {
  if (typeof window === "undefined") return { ...defaultAlarmSettings };
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ALARM);
    if (raw) return { ...defaultAlarmSettings, ...JSON.parse(raw) };
  } catch (_e) {
    // Ignore parse / storage error
  }
  return { ...defaultAlarmSettings };
}

function saveAlarmSettings(s: AlarmSettings) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_ALARM, JSON.stringify(s));
  } catch (_e) {
    // Ignore storage write error
  }
}

function loadRawAlerts(): ActiveAlert[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY_ALERTS);
    if (raw) {
      const parsed = JSON.parse(raw) as ActiveAlert[];
      const validAlerts = parsed
        .filter(
          (a) =>
            a.detection &&
            Boolean(a.detection.zoneName && a.detection.zoneName.trim()) &&
            (a.detection.zoneName || "").trim().toLowerCase() !== "zone a" &&
            (a.detection.zoneId || "").trim().toLowerCase() !== "zone-a" &&
            typeof a.detection.confidence === "number" &&
            !isNaN(a.detection.confidence) &&
            a.detection.confidence > 0,
        )
        .map((a) => {
          const cleanName = resolveZoneName(a.detection.zoneName || a.detection.zoneId);
          if (cleanName && cleanName !== a.detection.zoneName) {
            return {
              ...a,
              detection: {
                ...a.detection,
                zoneName: cleanName,
              },
            };
          }
          return a;
        });
      if (validAlerts.length !== parsed.length || JSON.stringify(validAlerts) !== raw) {
        sessionStorage.setItem(STORAGE_KEY_ALERTS, JSON.stringify(validAlerts));
      }
      return validAlerts;
    }
  } catch (_e) {
    // Ignore parse error
  }
  return [];
}

function persistRawAlerts(alerts: ActiveAlert[]) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(STORAGE_KEY_ALERTS, JSON.stringify(alerts));
  } catch (_e) {
    // Ignore storage write error
  }
}

function pruneExpired(alerts: ActiveAlert[]): ActiveAlert[] {
  const cutoff = Date.now() - ALERT_TTL_MS;
  return alerts.filter((a) => a.receivedAt >= cutoff);
}

const initialState: AlarmState = {
  alerts: pruneExpired(loadRawAlerts()),
  settings: loadAlarmSettings(),
  isAlarmPlaying: false,
};

export const alarmSlice = createSlice({
  name: "alarm",
  initialState,
  reducers: {
    addAlert: (state, action: PayloadAction<Detection>) => {
      const incoming = action.payload;
      if (!incoming) return;
      const cleanZoneName = resolveZoneName(incoming.zoneName || incoming.zoneId);
      const detection: Detection = {
        ...incoming,
        zoneName: cleanZoneName,
      };
      // Must have a real zone from backend; never accept alerts with missing zone or dummy Zone A
      if (
        !detection.zoneName ||
        !detection.zoneName.trim() ||
        typeof detection.confidence !== "number" ||
        isNaN(detection.confidence) ||
        detection.confidence <= 0 ||
        detection.zoneName.trim().toLowerCase() === "zone a" ||
        (detection.zoneId || "").trim().toLowerCase() === "zone-a"
      ) {
        return;
      }
      if (state.alerts.some((a) => a.detection.id === detection.id)) {
        return;
      }
      state.alerts = [{ detection, receivedAt: Date.now(), dismissed: false }, ...state.alerts];
      persistRawAlerts(state.alerts);
    },
    dismissAlert: (state, action: PayloadAction<string>) => {
      const id = action.payload;
      state.alerts = state.alerts.map((a) =>
        a.detection.id === id ? { ...a, dismissed: true } : a,
      );
      persistRawAlerts(state.alerts);
      const remaining = state.alerts.filter(
        (a) => !a.dismissed && Date.now() - a.receivedAt < ALERT_TTL_MS,
      );
      if (remaining.length === 0) {
        state.isAlarmPlaying = false;
        stopAlarmSoundLoop();
      }
    },
    clearExpiredAlerts: (state) => {
      const before = state.alerts.length;
      state.alerts = pruneExpired(state.alerts);
      if (state.alerts.length !== before) {
        persistRawAlerts(state.alerts);
        const remaining = state.alerts.filter((a) => !a.dismissed);
        if (remaining.length === 0 && state.isAlarmPlaying) {
          state.isAlarmPlaying = false;
          stopAlarmSoundLoop();
        }
      }
    },
    updateSettings: (state, action: PayloadAction<Partial<AlarmSettings>>) => {
      state.settings = { ...state.settings, ...action.payload };
      saveAlarmSettings(state.settings);
      if (!state.settings.enabled && state.isAlarmPlaying) {
        state.isAlarmPlaying = false;
        stopAlarmSoundLoop();
      }
    },
    setAlarmPlaying: (state, action: PayloadAction<boolean>) => {
      state.isAlarmPlaying = action.payload;
      if (!action.payload) {
        stopAlarmSoundLoop();
      }
    },
  },
});

export const { addAlert, dismissAlert, clearExpiredAlerts, updateSettings, setAlarmPlaying } =
  alarmSlice.actions;

export const selectActiveAlerts = (state: { alarm: AlarmState }) => state.alarm.alerts;
export const selectAlarmSettings = (state: { alarm: AlarmState }) => state.alarm.settings;
export const selectIsAlarmPlaying = (state: { alarm: AlarmState }) => state.alarm.isAlarmPlaying;

// ─── Alarm Sound Engine (Web Audio API, no external files) ────────────────────

export const ALARM_SOUNDS = [
  { label: "Urgent Siren", id: "siren" },
  { label: "Alert Beep", id: "beep" },
  { label: "Warning Pulse", id: "pulse" },
  { label: "Klaxon", id: "klaxon" },
  { label: "Emergency Tone", id: "emergency" },
] as const;

let _audioCtx: AudioContext | null = null;
let _alarmIntervalId: ReturnType<typeof setInterval> | null = null;
let _alarmTimeoutId: ReturnType<typeof setTimeout> | null = null;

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
        for (let i = 0; i < 3; i++) {
          sweepFreq(ctx, 880, 440, now + i * 0.5, 0.45, v, "sawtooth");
          sweepFreq(ctx, 440, 880, now + i * 0.5 + 0.45, 0.45, v, "sawtooth");
        }
        break;
      }
      case 1: {
        for (let i = 0; i < 5; i++) {
          playNote(ctx, 1400, now + i * 0.18, 0.12, v, "square");
        }
        break;
      }
      case 2: {
        for (let i = 0; i < 4; i++) {
          playNote(ctx, 660, now + i * 0.35, 0.25, v, "triangle", 0.02, 0.08);
        }
        break;
      }
      case 3: {
        const klaxon = [980, 820, 650];
        klaxon.forEach((f, i) => {
          playNote(ctx, f, now + i * 0.22, 0.18, v, "sawtooth");
        });
        klaxon.forEach((f, i) => {
          playNote(ctx, f, now + 0.66 + i * 0.22, 0.18, v, "sawtooth");
        });
        break;
      }
      case 4: {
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

function stopAlarmSoundLoop() {
  if (_alarmIntervalId) {
    clearInterval(_alarmIntervalId);
    _alarmIntervalId = null;
  }
  if (_alarmTimeoutId) {
    clearTimeout(_alarmTimeoutId);
    _alarmTimeoutId = null;
  }
}

// ─── Animal-aware sound resolution ────────────────────────────────────────────
// Birds always trigger the "Alert Beep" (index 1).
// All other animals use their per-animal override from settings.animalSounds,
// falling back to the global settings.soundIndex.
export function resolveAlarmSoundIndex(
  settings: AlarmSettings,
  animalClass?: string,
): number {
  const cls = (animalClass || "").toLowerCase().trim();
  if (cls === "bird") {
    return 1; // Always "Alert Beep" for birds
  }
  if (cls && settings.animalSounds && typeof settings.animalSounds[cls] === "number") {
    return settings.animalSounds[cls];
  }
  return settings.soundIndex;
}

export function startContinuousAlarm(
  dispatch: Dispatch,
  settings: AlarmSettings,
  detection?: { animalClass?: string },
) {
  if (!settings.enabled) return;

  stopAlarmSoundLoop();
  dispatch(setAlarmPlaying(true));

  const soundIndex = resolveAlarmSoundIndex(settings, detection?.animalClass);

  playAlarmSound(soundIndex, settings.volume);

  _alarmIntervalId = setInterval(() => {
    if (settings.enabled) {
      playAlarmSound(soundIndex, settings.volume);
    }
  }, 3000);

  _alarmTimeoutId = setTimeout(
    () => {
      stopAlarmSoundLoop();
      dispatch(setAlarmPlaying(false));
    },
    5 * 60 * 1000,
  );
}

export function stopContinuousAlarm(dispatch: Dispatch) {
  stopAlarmSoundLoop();
  dispatch(setAlarmPlaying(false));
}

export default alarmSlice.reducer;
