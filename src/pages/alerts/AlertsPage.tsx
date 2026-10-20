import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SeverityBadge } from "@/components/alerts/SeverityBadge";
import { ShieldAlert, RefreshCw, Clock, MapPin, Eye, Bell } from "lucide-react";
import { animalLabel, severityFor } from "@/lib/constants";
import {
  fetchAllDetections,
  subscribeToWebSocketDetections,
  resolveZoneName,
  type Detection,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export function AlertsPage() {
  const [alerts, setAlerts] = useState<Detection[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAlert, setSelectedAlert] = useState<Detection | null>(null);

  // Load detections from backend and subscribe to real-time updates
  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    fetchAllDetections().then((data) => {
      if (isMounted) {
        // Filter out non-alerts if needed, but usually all detections are alerts
        // Let's sort them by timestamp descending
        setAlerts(data);
        setLoading(false);
      }
    });

    const unsubscribe = subscribeToWebSocketDetections((newDet) => {
      if (isMounted) {
        const name = (newDet.animalName || newDet.animalClass || "").toLowerCase();
        if (name.includes("no_animal") || name.includes("uncertain") || name === "none") {
          return;
        }
        setAlerts((prev) => [newDet, ...prev.filter((d) => d.id !== newDet.id)]);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-status-critical/20 bg-status-critical/5 p-5 shadow-sm">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-status-critical">
            <ShieldAlert className="h-6 w-6" /> Live Alert Center
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time critical security alerts and intrusion detections.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-3 w-3 rounded-full bg-status-critical animate-pulse" />
          <span className="text-sm font-semibold text-status-critical uppercase tracking-wider">
            Monitoring Active
          </span>
        </div>
      </div>

      {/* Grid of Alerts */}
      <Card className="flex flex-col min-h-[400px] border-none bg-transparent shadow-none">
        {loading ? (
          <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
            <RefreshCw className="mr-2 h-5 w-5 animate-spin" /> Fetching live alerts from backend...
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border bg-card p-12 text-center text-muted-foreground">
            <Bell className="h-10 w-10 text-brand-300" />
            <p className="text-lg font-medium text-foreground">No alerts detected</p>
            <p className="text-sm">The system is currently clear of any intrusions.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {alerts.map((alert) => {
              const sev = severityFor(alert.animalClass);
              return (
                <div
                  key={alert.id}
                  className={cn(
                    "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border bg-card transition-all hover:shadow-lg hover:-translate-y-1",
                    sev === "critical"
                      ? "border-status-critical/40 hover:border-status-critical"
                      : sev === "warning"
                      ? "border-status-warning/40 hover:border-status-warning"
                      : "border-border hover:border-brand-500",
                  )}
                  onClick={() => setSelectedAlert(alert)}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
                    <img
                      src={alert.imageUrl}
                      alt={alert.animalName}
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (alert.animalClass === "elephant") {
                          target.src = "/images/elephant.jpg";
                        }
                      }}
                      className="h-full w-full object-cover opacity-90 transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    
                    <div className="absolute left-3 top-3">
                      <SeverityBadge severity={sev} />
                    </div>
                    
                    <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                      <div className="text-white">
                        <div className="font-bold text-lg drop-shadow-md">
                          {alert.animalName || animalLabel[alert.animalClass] || alert.animalClass}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-zinc-300 drop-shadow-sm mt-0.5">
                          <MapPin className="h-3 w-3" />
                          <span className="truncate">{alert.zoneName || resolveZoneName(alert.zoneId)}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end text-white">
                        <span className="text-lg font-bold drop-shadow-md leading-none">
                          {Math.round(alert.confidence * 100)}%
                        </span>
                        <span className="text-[10px] text-zinc-300 uppercase tracking-wider font-semibold">
                          Confidence
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 border-t bg-muted/20">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </div>
                    <Button variant="ghost" size="sm" className="h-7 text-xs font-semibold hover:bg-brand-100 hover:text-brand-700">
                      <Eye className="mr-1.5 h-3.5 w-3.5" /> View Details
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!selectedAlert} onOpenChange={(o) => !o && setSelectedAlert(null)}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden bg-card border-none shadow-2xl">
          {selectedAlert && (
            <div className="flex flex-col md:flex-row h-full">
              {/* Left Side: Image */}
              <div className="relative w-full md:w-3/5 bg-zinc-950 aspect-video md:aspect-auto">
                <img
                  src={selectedAlert.imageUrl}
                  alt={selectedAlert.animalName}
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (selectedAlert.animalClass === "elephant") {
                      target.src = "/images/elephant.jpg";
                    }
                  }}
                  className="h-full w-full object-cover"
                />
                <div className="absolute top-4 left-4">
                  <SeverityBadge severity={severityFor(selectedAlert.animalClass)} className="shadow-lg" />
                </div>
              </div>

              {/* Right Side: Info Panel */}
              <div className="w-full md:w-2/5 flex flex-col p-6 bg-card border-l">
                <DialogHeader className="mb-6 space-y-1 text-left">
                  <DialogTitle className="text-2xl font-black text-foreground">
                    {selectedAlert.animalName || animalLabel[selectedAlert.animalClass] || selectedAlert.animalClass}
                  </DialogTitle>
                  <p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                    Intrusion Alert
                  </p>
                </DialogHeader>

                <div className="flex flex-col gap-5 flex-1">
                  <div className="grid grid-cols-2 gap-4">
                    <InfoBlock label="Confidence" value={`${Math.round(selectedAlert.confidence * 100)}%`} highlight />
                    <InfoBlock label="Status" value={selectedAlert.status || "DETECTED"} />
                  </div>
                  
                  <div className="space-y-4 pt-4 border-t">
                    <div className="flex items-start gap-3">
                      <div className="rounded-md bg-brand-100 p-2 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400">
                        <MapPin className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Location</div>
                        <div className="font-medium text-foreground">{selectedAlert.zoneName || resolveZoneName(selectedAlert.zoneId)}</div>
                      </div>
                    </div>

                    {selectedAlert.detectedArea && (
                      <div className="flex items-start gap-3">
                        <div className="rounded-md bg-brand-100 p-2 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400">
                          <Eye className="h-4 w-4" />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Detected Area</div>
                          <div className="font-medium text-foreground">{selectedAlert.detectedArea}</div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-start gap-3">
                      <div className="rounded-md bg-brand-100 p-2 text-brand-700 dark:bg-brand-900/30 dark:text-brand-400">
                        <Clock className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Time Detected</div>
                        <div className="font-medium text-foreground">{new Date(selectedAlert.timestamp).toLocaleString()}</div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto pt-6">
                    <Button
                      className={cn(
                        "w-full font-bold shadow-md h-11",
                        severityFor(selectedAlert.animalClass) === "critical"
                          ? "bg-status-critical hover:bg-status-critical/90"
                          : "bg-brand-600 hover:bg-brand-700"
                      )}
                      onClick={() => setSelectedAlert(null)}
                    >
                      Acknowledge Alert
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function InfoBlock({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex flex-col">
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
        {label}
      </span>
      <span className={cn("text-lg font-bold", highlight ? "text-foreground" : "text-muted-foreground")}>
        {value}
      </span>
    </div>
  );
}
