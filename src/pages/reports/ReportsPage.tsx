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
import { Download, FileText, RefreshCw, ShieldAlert, CheckCircle2, AlertTriangle, Layers } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { animalLabel, severityFor } from "@/lib/constants";
import { fetchAllDetections, subscribeToWebSocketDetections, fetchZonesFromBackend, type Detection } from "@/lib/api";
import type { Zone } from "@/lib/types";
import { exportReportToCSV, exportReportToPDF } from "@/lib/reportExport";
import { toast } from "sonner";

export function ReportsPage() {
  const [detections, setDetections] = useState<Detection[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);
  const [zoneId, setZoneId] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);

  // Load from backend on mount + real-time WebSocket updates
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

  // Unique zones from detections + fetched zones
  const reportZones = useMemo(() => {
    const seen = new Map<string, string>();
    detections.forEach((d) => seen.set(d.zoneId, d.zoneName || d.zoneId));
    zones.forEach((z) => seen.set(z.id, z.name));
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [detections, zones]);

  const currentZoneName = useMemo(() => {
    if (zoneId === "all") return "All Zones";
    const found = reportZones.find((z) => z.id === zoneId);
    return found ? found.name : zoneId;
  }, [zoneId, reportZones]);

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

  const handleExportPDF = async () => {
    if (filtered.length === 0) {
      toast.warning("No detection records found for the selected filter.");
      return;
    }
    try {
      setIsExportingPdf(true);
      toast.info("Generating PDF report, please wait…");
      // Short delay to allow UI to render spinner
      await new Promise((resolve) => setTimeout(resolve, 80));
      exportReportToPDF(filtered, { zoneName: currentZoneName, from, to }, byAnimal);
      toast.success("PDF report downloaded successfully!");
    } catch (err) {
      console.error("PDF generation failed:", err);
      toast.error("Failed to generate PDF report.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportCSV = async () => {
    if (filtered.length === 0) {
      toast.warning("No detection records found for the selected filter.");
      return;
    }
    try {
      setIsExportingCsv(true);
      await new Promise((resolve) => setTimeout(resolve, 80));
      exportReportToCSV(filtered, { zoneName: currentZoneName, from, to }, byAnimal);
      toast.success("CSV report downloaded successfully!");
    } catch (err) {
      console.error("CSV generation failed:", err);
      toast.error("Failed to generate CSV report.");
    } finally {
      setIsExportingCsv(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Filter and Export Bar */}
      <Card className="p-4 shadow-sm border-border/60">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <div>
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Zone Filter
              </Label>
              <Select value={zoneId} onValueChange={setZoneId}>
                <SelectTrigger className="mt-1.5 h-10 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Zones ({detections.length} total)</SelectItem>
                  {reportZones.map((z) => (
                    <SelectItem key={z.id} value={z.id}>
                      {z.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="rf" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                From Date
              </Label>
              <Input
                id="rf"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="mt-1.5 h-10 w-full"
              />
            </div>
            <div>
              <Label htmlFor="rt" className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                To Date
              </Label>
              <Input
                id="rt"
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="mt-1.5 h-10 w-full"
              />
            </div>
          </div>

          <div className="flex flex-col shrink-0">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Export Report
            </Label>
            <div className="mt-1.5 flex items-center gap-2.5">
              <Button
                variant="outline"
                className="h-10 px-4 border-brand-300 hover:bg-brand-50 hover:text-brand-900 font-medium whitespace-nowrap"
                onClick={handleExportPDF}
                disabled={loading || isExportingPdf}
              >
                {isExportingPdf ? (
                  <RefreshCw className="mr-1.5 h-4 w-4 animate-spin text-brand-700" />
                ) : (
                  <FileText className="mr-1.5 h-4 w-4 text-brand-700" />
                )}
                PDF Report
              </Button>
              <Button
                className="h-10 px-4 bg-brand-700 hover:bg-brand-600 text-white font-medium shadow-sm transition-all whitespace-nowrap"
                onClick={handleExportCSV}
                disabled={loading || isExportingCsv}
              >
                {isExportingCsv ? (
                  <RefreshCw className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-1.5 h-4 w-4" />
                )}
                CSV Export
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card className="flex h-48 items-center justify-center text-sm text-muted-foreground border-dashed">
          <RefreshCw className="mr-2 h-5 w-5 animate-spin text-brand-700" /> Loading telemetry and report data…
        </Card>
      ) : (
        <>
          {/* Summary Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4 border-l-4 border-l-brand-600 shadow-sm">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Total Incursions
              </h3>
              <div className="mt-2 text-3xl font-extrabold text-brand-900">{filtered.length}</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Scope: <span className="font-medium text-foreground">{currentZoneName}</span>
              </p>
            </Card>

            <Card className="p-4 border-l-4 border-l-destructive shadow-sm">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                High Risk Threats
              </h3>
              <div className="mt-2 text-3xl font-extrabold text-destructive">
                {filtered.filter((d) => severityFor(d.animalClass) === "critical").length}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Elephants & Wild Boars</p>
            </Card>

            <Card className="p-4 border-l-4 border-l-amber-500 shadow-sm">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Deterrents Triggered
              </h3>
              <div className="mt-2 text-3xl font-extrabold text-amber-700">
                {filtered.filter((d) => d.deterrentActivated).length}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">Repulsion actions executed</p>
            </Card>

            <Card className="p-4 border-l-4 border-l-blue-500 shadow-sm">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Target Zone
              </h3>
              <div className="mt-2 text-lg font-bold text-foreground truncate" title={currentZoneName}>
                {currentZoneName}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {from || to ? `${from || "Start"} → ${to || "Today"}` : "All historical dates"}
              </p>
            </Card>
          </div>

          {/* Breakdown by Animal Class */}
          <Card className="p-4 shadow-sm">
            <h3 className="mb-3 text-sm font-semibold text-foreground flex items-center gap-2">
              <Layers className="h-4 w-4 text-brand-700" /> Species Breakdown in Selected Range
            </h3>
            <div className="flex flex-wrap gap-2.5">
              {byAnimal.map((b) => (
                <div
                  key={b.animal}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-50 border border-brand-200/80 px-3.5 py-1.5 text-sm font-medium text-brand-900"
                >
                  <span>{b.animal}</span>
                  <Badge variant="secondary" className="bg-brand-200/70 text-brand-900 font-bold px-1.5 py-0.5 text-xs">
                    {b.count}
                  </Badge>
                </div>
              ))}
              {byAnimal.length === 0 && (
                <span className="text-sm text-muted-foreground italic py-1">
                  No detection events recorded for the selected filter criteria.
                </span>
              )}
            </div>
          </Card>

          {/* Incursion Trend Chart */}
          <Card className="p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-foreground">Incursion Trend Over Time</h3>
              <span className="text-xs text-muted-foreground">Daily detection count</span>
            </div>
            <div className="h-64">
              {trend.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  No trend data available for selected filter.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8F1EB" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#5C6E63" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#5C6E63" }} allowDecimals={false} />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="count"
                      name="Detections"
                      stroke="#14532D"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "#14532D" }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          {/* Detailed Records Log Table */}
          <Card className="p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Detection Incident Log</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Showing {Math.min(filtered.length, 15)} of {filtered.length} total records (PDF & CSV include all {filtered.length} records)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportPDF}
                  disabled={filtered.length === 0 || isExportingPdf}
                  className="h-8 text-xs border-brand-300 text-brand-800"
                >
                  <FileText className="mr-1 h-3.5 w-3.5" /> Export PDF
                </Button>
                <Button
                  size="sm"
                  onClick={handleExportCSV}
                  disabled={filtered.length === 0 || isExportingCsv}
                  className="h-8 text-xs bg-brand-700 hover:bg-brand-600 text-white"
                >
                  <Download className="mr-1 h-3.5 w-3.5" /> Export CSV
                </Button>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="py-12 text-center text-sm text-muted-foreground border rounded-md border-dashed">
                No matching detection incidents recorded.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="w-[180px]">Timestamp</TableHead>
                      <TableHead>Zone</TableHead>
                      <TableHead>Detected Area</TableHead>
                      <TableHead>Species</TableHead>
                      <TableHead>Confidence</TableHead>
                      <TableHead>Threat Severity</TableHead>
                      <TableHead className="text-right">Deterrent</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.slice(0, 15).map((d) => {
                      const species = d.animalName || animalLabel[d.animalClass] || d.animalClass;
                      const severity = severityFor(d.animalClass);
                      const confPct = `${Math.round(d.confidence * 100)}%`;
                      const area = d.detectedArea || "General Area";

                      return (
                        <TableRow key={d.id} className="hover:bg-muted/30">
                          <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(d.timestamp).toLocaleString("en-US", {
                              month: "short",
                              day: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })}
                          </TableCell>
                          <TableCell className="font-medium text-foreground text-xs whitespace-nowrap">
                            {d.zoneName || d.zoneId}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {area}
                          </TableCell>
                          <TableCell className="font-medium text-xs">
                            {species}
                          </TableCell>
                          <TableCell className="text-xs">
                            <span className="font-semibold">{confPct}</span>
                          </TableCell>
                          <TableCell>
                            {severity === "critical" ? (
                              <Badge variant="destructive" className="text-[10px] uppercase font-bold py-0.5">
                                <ShieldAlert className="mr-1 h-3 w-3" /> Critical
                              </Badge>
                            ) : severity === "warning" ? (
                              <Badge className="bg-amber-500 hover:bg-amber-600 text-white text-[10px] uppercase font-bold py-0.5">
                                <AlertTriangle className="mr-1 h-3 w-3" /> Warning
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px] uppercase font-semibold py-0.5">
                                Info
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {d.deterrentActivated ? (
                              <span className="inline-flex items-center text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-600" /> Active
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">None</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

