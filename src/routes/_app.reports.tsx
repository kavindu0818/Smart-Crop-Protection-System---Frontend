import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Download, FileText, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { animalLabel, zones } from "@/lib/mock-data";
import {
  fetchAllDetections,
  subscribeToWebSocketDetections,
  type Detection,
} from "@/lib/api";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/reports")({
  head: () => ({
    meta: [
      { title: "Reports — CropGuard" },
      { name: "description", content: "Generate zone-level detection reports." },
      { property: "og:title", content: "Reports — CropGuard" },
      { property: "og:description", content: "Generate detection reports by zone." },
    ],
  }),
  component: ReportsPage,
});

function ReportsPage() {
  const [detections, setDetections] = useState<Detection[]>([]);
  const [loading, setLoading] = useState(true);
  const [zoneId, setZoneId] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Load from backend on mount + real-time WebSocket updates
  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    fetchAllDetections().then((data) => {
      if (isMounted) {
        setDetections(data);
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

  // Unique zones from detections + static zones
  const reportZones = useMemo(() => {
    const seen = new Map<string, string>();
    detections.forEach((d) => seen.set(d.zoneId, d.zoneName || d.zoneId));
    zones.forEach((z) => seen.set(z.id, z.name));
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [detections]);

  const filtered = useMemo(() => {
    return detections.filter((d) => {
      if (zoneId !== "all" && d.zoneId !== zoneId) return false;
      if (from && new Date(d.timestamp) < new Date(from)) return false;
      if (to && new Date(d.timestamp) > new Date(to + "T23:59:59")) return false;
      return true;
    });
  }, [detections, zoneId, from, to]);

  const byAnimal = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach((d) => {
      const label = d.animalName || animalLabel[d.animalClass] || d.animalClass;
      map[label] = (map[label] || 0) + 1;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([animal, count]) => ({ animal, count }));
  }, [filtered]);

  const trend = useMemo(() => {
    const map: Record<string, number> = {};
    filtered.forEach((d) => {
      const day = d.timestamp.slice(0, 10);
      map[day] = (map[day] || 0) + 1;
    });
    return Object.entries(map)
      .sort()
      .map(([day, count]) => ({ day: day.slice(5), count }));
  }, [filtered]);

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label>Zone</Label>
            <Select value={zoneId} onValueChange={setZoneId}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All zones</SelectItem>
                {reportZones.map((z) => (
                  <SelectItem key={z.id} value={z.id}>
                    {z.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="rf">From</Label>
            <Input
              id="rf"
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="rt">To</Label>
            <Input
              id="rt"
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1"
            />
          </div>
          <div className="flex items-end gap-2">
            <Button
              variant="outline"
              className="min-h-11 flex-1"
              onClick={() => toast.success("PDF export queued")}
            >
              <FileText className="mr-1 h-4 w-4" /> PDF
            </Button>
            <Button
              className="min-h-11 flex-1 bg-brand-700 hover:bg-brand-500"
              onClick={() => toast.success("CSV export downloaded")}
            >
              <Download className="mr-1 h-4 w-4" /> CSV
            </Button>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card className="flex h-40 items-center justify-center text-sm text-muted-foreground">
          <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Loading report data from backend…
        </Card>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-4">
              <h3 className="text-sm font-semibold text-foreground">Total detections</h3>
              <div className="mt-2 text-4xl font-bold text-brand-700">{filtered.length}</div>
              <p className="mt-1 text-xs text-muted-foreground">Within selected range</p>
            </Card>
            <Card className="p-4 lg:col-span-2">
              <h3 className="mb-2 text-sm font-semibold text-foreground">By animal class</h3>
              <div className="flex flex-wrap gap-2">
                {byAnimal.map((b) => (
                  <span
                    key={b.animal}
                    className="rounded-md bg-brand-200 px-3 py-1 text-sm font-medium text-brand-900"
                  >
                    {b.animal}: {b.count}
                  </span>
                ))}
                {byAnimal.length === 0 && (
                  <span className="text-sm text-muted-foreground">
                    No backend data in selected range.
                  </span>
                )}
              </div>
            </Card>
          </div>

          <Card className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-foreground">Trend</h3>
            <div className="h-64">
              {trend.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  No trend data to display.
                </div>
              ) : (
                <ResponsiveContainer>
                  <LineChart data={trend} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8F1EB" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#5C6E63" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#5C6E63" }} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="count"
                      stroke="#14532D"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
