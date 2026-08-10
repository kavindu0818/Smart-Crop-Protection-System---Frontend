/**
 * AlertBanner.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders a persistent alert overlay at the top of the app. Each alert
 * survives page refresh (sessionStorage) and auto-dismisses after 5 minutes.
 */

import { useSyncExternalStore, useEffect, useState, useCallback } from "react";
import { X, AlertOctagon, AlertTriangle, Info, Volume2, VolumeX } from "lucide-react";
import { alarmStore, playAlarmSound } from "@/lib/alarm-store";
import type { ActiveAlert } from "@/lib/alarm-store";
import { cn } from "@/lib/utils";

const ALERT_TTL_MS = 5 * 60 * 1000;

const SEVERITY_CFG = {
  critical: {
    bg: "bg-red-600",
    border: "border-red-700",
    icon: AlertOctagon,
    label: "Critical Alert",
  },
  warning: {
    bg: "bg-amber-500",
    border: "border-amber-600",
    icon: AlertTriangle,
    label: "Warning Alert",
  },
  info: {
    bg: "bg-blue-500",
    border: "border-blue-600",
    icon: Info,
    label: "Detection",
  },
} as const;

function getSeverity(animalClass: string): "critical" | "warning" | "info" {
  if (animalClass === "elephant" || animalClass === "wild_boar") return "critical";
  if (animalClass === "monkey" || animalClass === "bird") return "warning";
  return "info";
}

function formatTimeLeft(receivedAt: number): string {
  const elapsed = Date.now() - receivedAt;
  const left = Math.max(0, ALERT_TTL_MS - elapsed);
  const m = Math.floor(left / 60000);
  const s = Math.floor((left % 60000) / 1000);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

interface AlertBannerItemProps {
  alert: ActiveAlert;
}

function AlertBannerItem({ alert: a }: AlertBannerItemProps) {
  const sev = getSeverity(a.detection.animalClass);
  const cfg = SEVERITY_CFG[sev];
  const Icon = cfg.icon;
  const [, setTick] = useState(0);

  const isAlarmPlaying = useSyncExternalStore(
    alarmStore.subscribe.bind(alarmStore),
    () => alarmStore.isAlarmPlaying(),
    () => false
  );

  // Tick every second to update countdown without touching store
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const handleStopAlarm = useCallback(() => {
    alarmStore.stopAlarm();
  }, []);

  const handleReplayAlarm = useCallback(() => {
    const settings = alarmStore.getSettings();
    alarmStore.startAlarm();
  }, []);

  const handleDismiss = useCallback(() => {
    alarmStore.dismissAlert(a.detection.id);
  }, [a.detection.id]);

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg text-white",
        cfg.bg,
        cfg.border,
      )}
      role="alert"
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wide opacity-90">
            {cfg.label}
          </span>
          <span className="rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-mono">
            {formatTimeLeft(a.receivedAt)}
          </span>
        </div>
        <div className="mt-0.5 truncate text-sm font-semibold">
          {a.detection.animalName} detected in{" "}
          <span className="font-bold">{a.detection.zoneName || a.detection.zoneId}</span>
        </div>
        <div className="mt-0.5 text-xs opacity-80">
          Confidence: {Math.round(a.detection.confidence * 100)}% ·{" "}
          {new Date(a.detection.timestamp).toLocaleTimeString()}
          {a.detection.status && ` · ${a.detection.status}`}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {isAlarmPlaying ? (
          <button
            aria-label="Stop alarm"
            onClick={handleStopAlarm}
            className="flex items-center gap-1 rounded bg-black/30 px-2 py-1 text-xs font-medium hover:bg-black/50 transition-colors"
          >
            <VolumeX className="h-4 w-4" />
            <span>Silence</span>
          </button>
        ) : (
          <button
            aria-label="Replay alarm sound"
            onClick={handleReplayAlarm}
            className="rounded p-1 opacity-70 hover:opacity-100 hover:bg-white/20 transition-colors"
            title="Start Alarm"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        )}
        <button
          aria-label="Dismiss alert"
          onClick={handleDismiss}
          className="rounded p-1 opacity-70 hover:opacity-100 hover:bg-white/20 transition-colors"
          title="Dismiss Alert"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// Stable snapshot selectors — these must not mutate state
const getSnapshot = () => alarmStore.getAlerts();
const getServerSnapshot = () => [] as ActiveAlert[]; // SSR safe empty

export function AlertBanner() {
  const alerts = useSyncExternalStore(
    alarmStore.subscribe.bind(alarmStore),
    getSnapshot,
    getServerSnapshot,
  );

  // Prune expired every 30 seconds — runs the mutation outside of render
  useEffect(() => {
    const id = setInterval(() => alarmStore.clearExpiredAlerts(), 30_000);
    return () => clearInterval(id);
  }, []);

  // Filter client-side without mutating store (handles time passing between prune intervals)
  const now = Date.now();
  const visible = alerts.filter(
    (a) => !a.dismissed && now - a.receivedAt < ALERT_TTL_MS,
  );

  if (visible.length === 0) return null;

  return (
    <div
      className="pointer-events-auto fixed top-14 left-0 right-0 z-50 flex flex-col gap-2 px-4 pt-2"
      aria-live="polite"
      aria-label="Active animal detection alerts"
    >
      {visible.slice(0, 5).map((a) => (
        <AlertBannerItem key={a.detection.id} alert={a} />
      ))}
      {visible.length > 5 && (
        <div className="text-center text-xs text-muted-foreground py-1">
          +{visible.length - 5} more alerts
        </div>
      )}
    </div>
  );
}
