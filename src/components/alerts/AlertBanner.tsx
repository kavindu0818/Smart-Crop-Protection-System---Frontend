/**
 * AlertBanner.tsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders a persistent alert overlay at the top-center of the app using Redux state.
 * Each alert survives page refresh (sessionStorage) and auto-dismisses after 5 minutes.
 */

import { useEffect, useState, useCallback } from "react";
import { X, AlertOctagon, AlertTriangle, Info, Volume2, VolumeX } from "lucide-react";
import {
  useAppSelector,
  useAppDispatch,
  dismissAlert,
  clearExpiredAlerts,
  startContinuousAlarm,
  stopContinuousAlarm,
  selectActiveAlerts,
  selectAlarmSettings,
  selectIsAlarmPlaying,
  type ActiveAlert,
} from "@/store";
import { cn } from "@/lib/utils";
import { resolveZoneName } from "@/lib/api";

const ALERT_TTL_MS = 5 * 60 * 1000;

const SEVERITY_CFG = {
  critical: {
    wrapper: "bg-gradient-to-r from-red-600 to-red-500 border-red-700 shadow-red-500/40 text-white",
    icon: AlertOctagon,
    iconColor: "text-white",
    iconBg: "bg-white/20",
    label: "Critical Alert",
    labelColor: "text-red-50",
    mutedColor: "text-red-100",
    buttonBg: "hover:bg-white/20",
    pulse: "animate-pulse",
  },
  warning: {
    wrapper: "bg-gradient-to-r from-amber-500 to-amber-400 border-amber-600 shadow-amber-500/40 text-white",
    icon: AlertTriangle,
    iconColor: "text-white",
    iconBg: "bg-white/20",
    label: "Warning Alert",
    labelColor: "text-amber-50",
    mutedColor: "text-amber-100",
    buttonBg: "hover:bg-white/20",
    pulse: "",
  },
  info: {
    wrapper: "bg-gradient-to-r from-blue-600 to-blue-500 border-blue-700 shadow-blue-500/40 text-white",
    icon: Info,
    iconColor: "text-white",
    iconBg: "bg-white/20",
    label: "Detection",
    labelColor: "text-blue-50",
    mutedColor: "text-blue-100",
    buttonBg: "hover:bg-white/20",
    pulse: "",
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
  const dispatch = useAppDispatch();
  const settings = useAppSelector(selectAlarmSettings);
  const isAlarmPlaying = useAppSelector(selectIsAlarmPlaying);

  const sev = getSeverity(a.detection.animalClass);
  const cfg = SEVERITY_CFG[sev];
  const Icon = cfg.icon;
  const [, setTick] = useState(0);

  // Tick every second to update countdown without touching store
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const handleStopAlarm = useCallback(() => {
    stopContinuousAlarm(dispatch);
  }, [dispatch]);

  const handleReplayAlarm = useCallback(() => {
    startContinuousAlarm(dispatch, settings, { animalClass: a.detection.animalClass });
  }, [dispatch, settings, a.detection.animalClass]);

  const handleDismiss = useCallback(() => {
    dispatch(dismissAlert(a.detection.id));
  }, [dispatch, a.detection.id]);

  return (
    <div
      className={cn(
        "group relative flex w-full items-start gap-4 rounded-xl border p-4 shadow-xl transition-all duration-500 ease-out",
        "animate-in slide-in-from-top-10 fade-in zoom-in-95",
        cfg.wrapper
      )}
      role="alert"
    >
      <div className={cn("mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-inner", cfg.iconBg, cfg.pulse)}>
        <Icon className={cn("h-5 w-5", cfg.iconColor)} aria-hidden />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={cn("text-xs font-bold uppercase tracking-wide", cfg.labelColor)}>
              {cfg.label}
            </span>
            <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-mono text-white/90">
              {formatTimeLeft(a.receivedAt)}
            </span>
          </div>
        </div>

        <div className="mt-1 text-sm font-semibold text-white drop-shadow-sm">
          <span className="capitalize">{a.detection.animalName}</span> detected in{" "}
          <span className="font-bold underline decoration-white/40 underline-offset-2">
            {a.detection.zoneName || resolveZoneName(a.detection.zoneId)}
          </span>
        </div>

        <div className={cn("mt-1 flex flex-wrap items-center gap-2 text-xs font-medium", cfg.mutedColor)}>
          <span>Confidence: {Math.round(a.detection.confidence * 100)}%</span>
          <span>&middot;</span>
          <span>{new Date(a.detection.timestamp).toLocaleTimeString()}</span>
          {a.detection.status && (
            <>
              <span>&middot;</span>
              <span className="uppercase tracking-wider">{a.detection.status}</span>
            </>
          )}
          {a.detection.detectedArea && (
            <>
              <span>&middot;</span>
              <span className="font-semibold">Detect Area: {a.detection.detectedArea}</span>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2">
        <button
          aria-label="Dismiss alert"
          onClick={handleDismiss}
          className={cn("rounded-full p-1.5 text-white/70 transition-colors hover:text-white", cfg.buttonBg)}
          title="Dismiss Alert"
        >
          <X className="h-4 w-4" />
        </button>

        {isAlarmPlaying ? (
          <button
            aria-label="Stop alarm"
            onClick={handleStopAlarm}
            className="flex items-center gap-1.5 rounded-md bg-black/20 px-2 py-1 text-xs font-medium text-white transition-colors hover:bg-black/40"
          >
            <VolumeX className="h-3.5 w-3.5" />
            <span>Silence</span>
          </button>
        ) : (
          <button
            aria-label="Replay alarm sound"
            onClick={handleReplayAlarm}
            className={cn("rounded-full p-1.5 text-white/70 transition-colors hover:text-white", cfg.buttonBg)}
            title="Start Alarm"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export function AlertBanner() {
  const dispatch = useAppDispatch();
  const alerts = useAppSelector(selectActiveAlerts);

  // Prune expired every 30 seconds
  useEffect(() => {
    const id = setInterval(() => {
      dispatch(clearExpiredAlerts());
    }, 30_000);
    return () => clearInterval(id);
  }, [dispatch]);

  // Filter client-side without mutating store (excluding dummy Zone A or invalid alerts)
  const now = Date.now();
  const visible = alerts.filter(
    (a) =>
      !a.dismissed &&
      now - a.receivedAt < ALERT_TTL_MS &&
      Boolean((a.detection.zoneName && a.detection.zoneName.trim()) || (a.detection.zoneId && a.detection.zoneId.trim())) &&
      (a.detection.zoneName || "").trim().toLowerCase() !== "zone a" &&
      (a.detection.zoneId || "").trim().toLowerCase() !== "zone-a" &&
      typeof a.detection.confidence === "number" &&
      !isNaN(a.detection.confidence) &&
      a.detection.confidence > 0,
  );

  if (visible.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed left-1/2 top-4 z-[100] flex w-full max-w-lg -translate-x-1/2 flex-col gap-3 sm:top-6"
      aria-live="polite"
      aria-label="Active animal detection alerts"
    >
      <div className="pointer-events-auto flex flex-col gap-3">
        {visible.slice(0, 5).map((a) => (
          <AlertBannerItem key={a.detection.id} alert={a} />
        ))}
        {visible.length > 5 && (
          <div className="mx-auto w-max rounded-full bg-white/90 px-4 py-1.5 text-xs font-medium text-slate-800 shadow-md backdrop-blur-sm dark:bg-slate-800/90 dark:text-slate-200">
            +{visible.length - 5} more active alerts
          </div>
        )}
      </div>
    </div>
  );
}


