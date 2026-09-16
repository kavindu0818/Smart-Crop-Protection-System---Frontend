import { useMemo, useState, useEffect } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { AlertOctagon, MapPin, Activity, ShieldAlert, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { SeverityBadge } from "@/components/alerts/SeverityBadge";
import { animalLabel, severityFor } from "@/lib/constants";
import type { AnimalClass, Zone } from "@/lib/types";
import {
  fetchAllDetections,
  subscribeToWebSocketDetections,
  fetchZonesFromBackend,
  resolveZoneName,
  type Detection,
} from "@/lib/api";
import { cn } from "@/lib/utils";

export function DashboardPage() {
  const [period, setPeriod] = useState<7 | 30 | 90>(30);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);

  // Load detections and zones from Spring Boot Backend REST API & subscribe to WebSocket
  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    Promise.all([
      fetchAllDetections(),
      fetchZonesFromBackend()
    ]).then(([detData, zonesData]) => {
      if (isMounted) {
        setDetections(detData);
        setZones(zonesData || []);
        setLoading(false);
      }
    });

    const unsubscribe = subscribeToWebSocketDetections((newDet) => {
      if (isMounted) {
        setDetections((prev) => [newDet, ...prev.filter((d) => d.id !== newDet.id)]);
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  const stats = useMemo(() => {
    const now = Date.now();
    const last24h = detections.filter(
      (d) => now - new Date(d.timestamp).getTime() < 24 * 3600 * 1000,
    ).length;
    const alertZones = zones.filter((z) => z.status === "alert").length;
    return { totalZones: zones.length, alertZones, last24h, total: detections.length };
  }, [detections, zones]);

  const chartData = useMemo(() => {
    const now = Date.now();
    const buckets: Record<string, { day: string; [key: string]: string | number }> = {};
    for (let i = period - 1; i >= 0; i--) {
      const d = new Date(now - i * 86400000);
      const key = d.toISOString().slice(5, 10);
      buckets[key] = { day: key };
    }
    detections.forEach((det) => {
      const key = det.timestamp.slice(5, 10);
      if (buckets[key]) {
        buckets[key][det.animalClass] = (Number(buckets[key][det.animalClass]) || 0) + 1;
      }
    });
    return Object.values(buckets);
  }, [period, detections]);

  const animalClasses: AnimalClass[] = ["elephant", "wild_boar", "deer", "monkey", "bird", "cow"];
  const colors: Record<string, string> = {
    elephant: "#C0392B",
    wild_boar: "#D97706",
    deer: "#14532D",
    monkey: "#2F7D4F",
    bird: "#2563EB",
    cow: "#16A34A",
  };

  const recent = detections.slice(0, 12);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total Zones" value={stats.totalZones} icon={MapPin} tone="brand" />
        <StatCard
          label="Zones in Alert"
          value={stats.alertZones}
          icon={ShieldAlert}
          tone="critical"
        />
        <StatCard label="Detections (24h)" value={stats.last24h} icon={Activity} tone="warning" />
        <StatCard label="Total Detections" value={stats.total} icon={AlertOctagon} tone="brand" />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-foreground">Detection Trend</h2>
              <p className="truncate text-xs text-muted-foreground">
                By animal class (Live from backend)
              </p>
            </div>
            <div className="flex shrink-0 rounded-md border border-border bg-muted p-0.5">
              {[7, 30, 90].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p as 7 | 30 | 90)}
                  className={cn(
                    "rounded px-2.5 py-1 text-xs font-medium",
                    period === p
                      ? "bg-brand-700 text-white"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {p}d
                </button>
              ))}
            </div>
          </div>
          <div className="h-72">
            {loading ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading data...
              </div>
            ) : detections.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No detections recorded in backend yet.
              </div>
            ) : (
              <ResponsiveContainer>
                <BarChart data={chartData} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8F1EB" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#5C6E63" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#5C6E63" }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {animalClasses.map((a) => (
                    <Bar
                      key={a}
                      dataKey={a}
                      stackId="s"
                      fill={colors[a]}
                      name={animalLabel[a] || a}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="flex max-h-[420px] flex-col p-4">
          <h2 className="text-sm font-semibold text-foreground">Live Alert Feed</h2>
          <p className="mb-3 text-xs text-muted-foreground">Latest backend detections</p>
          <div className="-mx-2 flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading alerts...
              </div>
            ) : recent.length === 0 ? (
              <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">
                No detections recorded yet.
              </div>
            ) : (
              <ul className="flex flex-col gap-2 px-2">
                {recent.map((d) => {
                  const zone = zones.find((z) => z.id === d.zoneId || z.id === d.zoneName);
                  const displayZoneName = (zone ? zone.name : null) || resolveZoneName(d.zoneName || d.zoneId);
                  const sev = severityFor(d.animalClass);
                  return (
                    <li key={d.id} className="rounded-md border border-border bg-white p-2.5">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">
                            {d.animalName || animalLabel[d.animalClass] || d.animalClass}
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {displayZoneName} · {new Date(d.timestamp).toLocaleString()}
                          </div>
                        </div>
                        <SeverityBadge severity={sev} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <h2 className="mb-3 text-sm font-semibold text-foreground">Zone Status</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {zones.map((z) => (
            <div
              key={z.id}
              className={cn(
                "rounded-lg border p-3",
                z.status === "alert"
                  ? "border-status-critical/40 bg-status-critical/5"
                  : "border-brand-200 bg-brand-50",
              )}
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-foreground">{z.name}</div>
                  <div className="text-xs capitalize text-muted-foreground">{z.type}</div>
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold",
                    z.status === "alert"
                      ? "bg-status-critical text-white"
                      : "bg-status-success text-white",
                  )}
                >
                  {z.status === "alert" ? "ALERT" : "NORMAL"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof Activity;
  tone: "brand" | "critical" | "warning";
}) {
  const toneClasses = {
    brand: "bg-brand-200 text-brand-900",
    critical: "bg-status-critical/10 text-status-critical",
    warning: "bg-status-warning/10 text-status-warning",
  }[tone];
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-md", toneClasses)}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs text-muted-foreground">{label}</div>
          <div className="text-2xl font-bold text-foreground">{value}</div>
        </div>
      </div>
    </Card>
  );
}
