import { useMemo, useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SeverityBadge } from "@/components/alerts/SeverityBadge";
import { RefreshCw } from "lucide-react";
import { animalLabel, severityFor } from "@/lib/constants";
import {
  fetchAllDetections,
  subscribeToWebSocketDetections,
  fetchZonesFromBackend,
  resolveZoneName,
  type Detection,
} from "@/lib/api";
import type { AnimalClass, Zone } from "@/lib/types";

const PAGE_SIZE = 8;

export function HistoryPage() {
  const [detections, setDetections] = useState<Detection[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);

  const [zone, setZone] = useState<string>("all");
  const [animal, setAnimal] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Detection | null>(null);

  // Load detections and zones from backend and subscribe to real-time updates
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

  const filtered = useMemo(() => {
    return detections.filter((d) => {
      if (zone !== "all" && d.zoneId !== zone && d.zoneName !== zone) return false;
      if (animal !== "all" && d.animalClass !== animal) return false;
      if (from && new Date(d.timestamp) < new Date(from)) return false;
      if (to && new Date(d.timestamp) > new Date(to + "T23:59:59")) return false;
      return true;
    });
  }, [detections, zone, animal, from, to]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Unique zones appearing in actual detections + fetched zones
  const detectionZones = useMemo(() => {
    const seen = new Map<string, string>();
    detections.forEach((d) => seen.set(d.zoneId, d.zoneName || d.zoneId));
    zones.forEach((z) => seen.set(z.id, z.name));
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [detections, zones]);

  const animalClasses = useMemo(() => {
    const seen = new Set<string>();
    detections.forEach((d) => seen.add(d.animalClass));
    return Array.from(seen) as AnimalClass[];
  }, [detections]);

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label className="text-xs">Zone</Label>
            <Select
              value={zone}
              onValueChange={(v) => {
                setZone(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All zones</SelectItem>
                {detectionZones.map((z) => (
                  <SelectItem key={z.id} value={z.id}>
                    {z.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Animal</Label>
            <Select
              value={animal}
              onValueChange={(v) => {
                setAnimal(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All animals</SelectItem>
                {animalClasses.map((a) => (
                  <SelectItem key={a} value={a}>
                    {animalLabel[a] || a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs" htmlFor="from">
              From
            </Label>
            <Input
              id="from"
              type="date"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
              className="mt-1"
            />
          </div>
          <div>
            <Label className="text-xs" htmlFor="to">
              To
            </Label>
            <Input
              id="to"
              type="date"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
              className="mt-1"
            />
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        {loading ? (
          <div className="flex h-40 items-center justify-center text-sm text-muted-foreground">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading detections from backend…
          </div>
        ) : (
          <>
            <div className="hidden md:block">
              <table className="w-full text-sm">
                <thead className="bg-brand-700 text-white">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold">Time</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Zone</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Animal</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Severity</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Confidence</th>
                    <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((d) => {
                    const sev = severityFor(d.animalClass);
                    const zone = zones.find((z) => z.id === d.zoneId || z.id === d.zoneName);
                    const displayZone = (zone ? zone.name : null) || resolveZoneName(d.zoneName || d.zoneId);
                    return (
                      <tr key={d.id} className="border-t border-border hover:bg-brand-50">
                        <td className="px-4 py-2.5">{new Date(d.timestamp).toLocaleString()}</td>
                        <td className="px-4 py-2.5">{displayZone}</td>
                        <td className="px-4 py-2.5">
                          {d.animalName || animalLabel[d.animalClass] || d.animalClass}
                        </td>
                        <td className="px-4 py-2.5">
                          <SeverityBadge severity={sev} />
                        </td>
                        <td className="px-4 py-2.5">{(d.confidence * 100).toFixed(0)}%</td>
                        <td className="px-4 py-2.5">{d.status || "—"}</td>
                        <td className="px-4 py-2.5 text-right">
                          <Button size="sm" variant="outline" onClick={() => setSelected(d)}>
                            View
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                  {pageItems.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                        {detections.length === 0
                          ? "No detections received from backend yet."
                          : "No detections match your filters."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-2 p-3 md:hidden">
              {pageItems.map((d) => {
                const sev = severityFor(d.animalClass);
                const zone = zones.find((z) => z.id === d.zoneId || z.id === d.zoneName);
                const displayZone = (zone ? zone.name : null) || resolveZoneName(d.zoneName || d.zoneId);
                return (
                  <button
                    key={d.id}
                    onClick={() => setSelected(d)}
                    className="min-h-11 rounded-md border border-border bg-white p-3 text-left"
                  >
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">
                          {d.animalName || animalLabel[d.animalClass] || d.animalClass}
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {displayZone} · {new Date(d.timestamp).toLocaleString()}
                        </div>
                        <div className="mt-1 text-xs text-muted-foreground">
                          {(d.confidence * 100).toFixed(0)}% · Status: {d.status || "—"}
                        </div>
                      </div>
                      <SeverityBadge severity={sev} />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between border-t border-border p-3 text-sm">
              <span className="text-muted-foreground">
                {filtered.length} result{filtered.length === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <span className="grid min-w-16 place-items-center text-xs text-muted-foreground">
                  Page {page} / {pageCount}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= pageCount}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Detection detail</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="flex flex-col gap-3">
              <img
                src={selected.imageUrl}
                alt={selected.animalName || animalLabel[selected.animalClass]}
                onError={(e) => {
                  const target = e.currentTarget;
                  if (selected.animalClass === "elephant") {
                    target.src = "/images/elephant.jpg";
                  }
                }}
                className="h-56 w-full rounded-md object-cover"
              />
              <div className="grid grid-cols-2 gap-3 text-sm">
                <Field
                  label="Animal"
                  value={
                    selected.animalName || animalLabel[selected.animalClass] || selected.animalClass
                  }
                />
                <Field
                  label="Zone"
                  value={
                    (zones.find((z) => z.id === selected.zoneId || z.id === selected.zoneName)?.name) ||
                    resolveZoneName(selected.zoneName || selected.zoneId)
                  }
                />
                <Field label="Confidence" value={`${(selected.confidence * 100).toFixed(0)}%`} />
                <Field label="Time" value={new Date(selected.timestamp).toLocaleString()} />
                <Field label="Status" value={selected.status || "—"} />
                <div>
                  <div className="text-xs text-muted-foreground">Severity</div>
                  <SeverityBadge severity={severityFor(selected.animalClass)} />
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium text-foreground">{value}</div>
    </div>
  );
}
