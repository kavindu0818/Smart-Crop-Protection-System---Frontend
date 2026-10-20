import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { Menu, VolumeX, BellRing } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { AlertBanner } from "@/components/alerts/AlertBanner";
import { subscribeToWebSocketDetections, fetchZonesFromBackend, resolveZoneName } from "@/lib/api";
import {
  useAppSelector,
  useAppDispatch,
  selectCurrentUser,
  selectIsAlarmPlaying,
  selectAlarmSettings,
  addAlert,
  startContinuousAlarm,
  stopContinuousAlarm,
} from "@/store";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const user = useAppSelector(selectCurrentUser);
  const isAlarmPlaying = useAppSelector(selectIsAlarmPlaying);
  const alarmSettings = useAppSelector(selectAlarmSettings);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (!user) navigate({ to: "/login" });
  }, [user, navigate]);

  // Global WebSocket subscription: runs for the entire lifetime of the app layout.
  // When a new detection arrives from the backend:
  //   1. Add it to the alarm slice (5-min TTL, persisted in sessionStorage).
  //   2. Start continuous 5-minute alarm sound loop (if enabled).
  useEffect(() => {
    // Prime registered zones cache on application mount
    fetchZonesFromBackend().catch(() => null);

    const unsubscribe = subscribeToWebSocketDetections((detection) => {
      const cleanDetection = {
        ...detection,
        zoneName: detection.zoneName || resolveZoneName(detection.zoneId),
      };
      dispatch(addAlert(cleanDetection));
      startContinuousAlarm(dispatch, alarmSettings, cleanDetection);
    });
    return () => unsubscribe();
  }, [dispatch, alarmSettings]);

  const title = titleFor(pathname);

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-white/95 px-4 backdrop-blur">
            <SidebarTrigger aria-label="Toggle sidebar">
              <Menu className="h-5 w-5" />
            </SidebarTrigger>
            <h1 className="truncate text-sm font-semibold text-foreground sm:text-base">{title}</h1>
            <div className="ml-auto flex items-center gap-2">
              {isAlarmPlaying && (
                <button
                  onClick={() => stopContinuousAlarm(dispatch)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white shadow-md hover:bg-red-700 animate-pulse transition-all"
                  aria-label="Silence alarm sound"
                >
                  <BellRing className="h-3.5 w-3.5 animate-bounce" />
                  <span>Stop Alarm</span>
                  <VolumeX className="h-3.5 w-3.5 ml-0.5" />
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-200 px-2.5 py-1 text-xs font-medium text-brand-900">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-status-success opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-status-success" />
                </span>
                Live
              </span>
            </div>
          </header>

          {/* Persistent alert banners – overlay below the header */}
          <AlertBanner />

          <main className="min-w-0 flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function titleFor(pathname: string) {
  if (pathname.startsWith("/dashboard")) return "Dashboard";
  if (pathname.startsWith("/monitoring")) return "Live Monitoring";
  if (pathname.startsWith("/alerts")) return "Live Alerts";
  if (pathname.startsWith("/history")) return "Alert History";
  if (pathname.startsWith("/zones")) return "Zone Management";
  if (pathname.startsWith("/cameras")) return "Camera Management";
  if (pathname.startsWith("/reports")) return "Reports";
  if (pathname.startsWith("/settings")) return "Account Settings";
  if (pathname.startsWith("/admin/users")) return "User Management";
  if (pathname.startsWith("/admin/settings")) return "System Settings";
  return "CropGuard";
}
