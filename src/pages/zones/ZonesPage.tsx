import { useState, useEffect, useRef } from "react";
import { Plus, Trash2, MapPin, Camera, Layers, Terminal, Image as ImageIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Zone, Point } from "@/lib/types";
import { CameraZoneDrawer } from "@/components/camera/CameraZoneDrawer";
import {
  fetchZonesFromBackend,
  saveZoneToBackend,
  deleteZoneFromBackend,
  fetchCamerasFromBackend,
  updateCameraZoneLink,
} from "@/lib/api";
import { cn } from "@/lib/utils";
import type { CameraDevice } from "@/lib/types";

export function ZonesPage() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [editing, setEditing] = useState<Zone | null>(null);
  const [openBasicDialog, setOpenBasicDialog] = useState(false);
  const [cameraDrawerOpen, setCameraDrawerOpen] = useState(false);

  useEffect(() => {
    // Fetch latest saved zones from backend database
    fetchZonesFromBackend().then((backendZones) => {
      if (backendZones && Array.isArray(backendZones)) {
        setZones(backendZones);
      }
    });
    // Fetch cameras so the zone drawer can show a camera picker
    fetchCamerasFromBackend().then((backendCameras) => {
      if (backendCameras && Array.isArray(backendCameras)) {
        setCameras(backendCameras);
      }
    });
  }, []);

  const persistZones = (newZones: Zone[]) => {
    setZones(newZones);
  };

  const openNewCameraZone = () => {
    setEditing(null);
    setCameraDrawerOpen(true);
  };

  const openNewBaseZone = () => {
    setEditing({
      id: `z_${Date.now()}`,
      name: "Base Crop Zone",
      type: "crop",
      status: "normal",
      sensorIds: ["CAM-01", "PIR-01"],
      imageUrl: "/images/zone.jpg",
      cameraSource: "Base Zone Image (zone.jpg)",
      color: "#22c55e",
      sensitivity: 50,
      enableBufferZone: true,
      bufferDistanceMeters: 20,
      polygonPoints: [
        { x: 0.2, y: 0.25 },
        { x: 0.8, y: 0.25 },
        { x: 0.8, y: 0.75 },
        { x: 0.2, y: 0.75 },
      ],
    });
    setCameraDrawerOpen(true);
  };

  const openEditCameraZone = (z: Zone) => {
    // If cameraId is missing on the zone object, resolve from loaded cameras list
    let resolvedZone = z;
    if (!resolvedZone.cameraId) {
      const linkedCam = cameras.find((c) => c.zoneId === z.id);
      if (linkedCam) {
        resolvedZone = {
          ...z,
          cameraId: linkedCam.id,
          cameraIp: linkedCam.ipAddress,
          ipWebcamUrl: linkedCam.ipWebcamUrl || linkedCam.ipAddress,
        };
      }
    }
    setEditing(resolvedZone);
    setCameraDrawerOpen(true);
  };

  const openNewBasicZone = () => {
    setEditing({
      id: `z_${Date.now()}`,
      name: "",
      type: "crop",
      status: "normal",
      sensorIds: [],
    });
    setOpenBasicDialog(true);
  };

  const saveZone = async (z: Zone) => {
    const idx = zones.findIndex((x) => x.id === z.id);
    let next: Zone[];
    if (idx >= 0) {
      next = [...zones];
      next[idx] = z;
    } else {
      next = [z, ...zones];
    }
    persistZones(next);
    setCameraDrawerOpen(false);
    setOpenBasicDialog(false);
    setEditing(null);

    // Save zone to backend database
    try {
      const saved = await saveZoneToBackend(z);
      const savedZoneId = saved?.id || z.id;

      // After zone is persisted, update the linked camera's zone_id in the Camera table
      if (z.cameraId) {
        await updateCameraZoneLink(z.cameraId, savedZoneId);
        // Also update local camera state so the Cameras page reflects the link immediately
        setCameras((prev) =>
          prev.map((cam) => {
            if (cam.id === z.cameraId) {
              return { ...cam, zoneId: savedZoneId };
            }
            if (cam.zoneId === savedZoneId) {
              return { ...cam, zoneId: undefined };
            }
            return cam;
          }),
        );
      }
    } catch (err) {
      console.warn("Backend save delayed:", err);
    }
  };

  const remove = async (id: string) => {
    const next = zones.filter((z) => z.id !== id);
    persistZones(next);
    try {
      await deleteZoneFromBackend(id);
    } catch (err) {
      console.warn("Backend delete delayed:", err);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 shadow-sm">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">Zone Management</h1>
          <p className="text-xs text-muted-foreground">
            Configure boundaries & crop protection zones. Draw polygons on your test field image or camera
            stream.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={openNewBaseZone}
            className="bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm font-semibold"
          >
            <ImageIcon className="mr-1.5 h-4 w-4" /> Add Base Zone
          </Button>
          <Button onClick={openNewCameraZone} className="bg-brand-700 hover:bg-brand-500 shadow-sm">
            <Camera className="mr-1.5 h-4 w-4" /> Draw Zone with Camera (OpenCV)
          </Button>
          <Button variant="outline" onClick={openNewBasicZone}>
            <Plus className="mr-1 h-4 w-4" /> Add Basic Zone
          </Button>
        </div>
      </div>

      {/* Live Camera Zone Drawer Studio Section */}
      {cameraDrawerOpen && (
        <div className="animate-in fade-in slide-in-from-top-4 duration-300">
          <CameraZoneDrawer
            initialZone={editing}
            onSave={saveZone}
            cameras={cameras}
            onCancel={() => {
              setCameraDrawerOpen(false);
              setEditing(null);
            }}
          />
        </div>
      )}

      {/* Python Script Hint Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-500/20 bg-brand-500/5 p-3 text-xs">
        <div className="flex items-center gap-2 text-foreground font-medium">
          <Terminal className="h-4 w-4 text-brand-600 dark:text-brand-400" />
          <span>Desktop Python OpenCV Edition Available:</span>
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
            python scripts/zone_manager_opencv.py
          </code>
        </div>
        <span className="text-muted-foreground">
          Runs native OpenCV `cv2.VideoCapture(0)` on desktop python.
        </span>
      </div>

      {/* Zones Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {zones.map((z) => (
          <Card key={z.id} className="overflow-hidden p-0 transition-shadow hover:shadow-md">
            {/* Boundary Polygon Preview Canvas Thumbnail */}
            <div className="relative h-32 w-full bg-zinc-950">
              <ZonePolygonThumbnail
                polygonPoints={z.polygonPoints}
                bufferPolygonPoints={z.bufferPolygonPoints}
                color={z.color}
                imageUrl={z.imageUrl}
              />
              <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm",
                    z.type === "boundary" ? "bg-red-600" : "bg-emerald-600",
                  )}
                >
                  {z.type}
                </span>
                {z.imageUrl && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-medium text-emerald-400 backdrop-blur">
                    <ImageIcon className="h-3 w-3" /> Base Image Zone
                  </span>
                )}
                {z.polygonPoints && z.polygonPoints.length >= 3 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
                    <Layers className="h-3 w-3 text-brand-400" /> Dual Boundary
                  </span>
                )}
              </div>
              <span
                className={cn(
                  "absolute right-2.5 top-2.5 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                  z.status === "alert"
                    ? "bg-red-600 text-white animate-pulse"
                    : "bg-emerald-600 text-white",
                )}
              >
                {z.status}
              </span>
            </div>

            <div className="p-4">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-brand-500" />
                <span className="truncate text-base font-bold text-foreground">{z.name}</span>
              </div>

              <div className="mt-1 text-xs text-muted-foreground">
                {z.cameraSource || "Default Camera"} · {z.sensorIds?.length || 0} Sensors Attached
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1">
                {z.sensorIds?.map((s) => (
                  <span
                    key={s}
                    className="rounded-md bg-brand-200 px-2 py-0.5 text-[11px] font-medium text-brand-900 dark:bg-brand-900/40 dark:text-brand-300"
                  >
                    {s}
                  </span>
                ))}
                {(!z.sensorIds || z.sensorIds.length === 0) && (
                  <span className="text-[11px] text-muted-foreground italic">
                    No sensors assigned
                  </span>
                )}
              </div>

              <div className="mt-4 flex gap-2 border-t pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => openEditCameraZone(z)}
                  className="flex-1 text-xs"
                >
                  <Camera className="mr-1 h-3.5 w-3.5 text-brand-500" /> Edit Boundary
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => remove(z.id)}
                  className="flex-1 text-xs text-status-critical hover:bg-status-critical/10"
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Basic Dialog for non-camera zone creation */}
      {openBasicDialog && editing && (
        <BasicZoneDialog
          open={openBasicDialog}
          onOpenChange={setOpenBasicDialog}
          zone={editing}
          onSave={saveZone}
        />
      )}
    </div>
  );
}

function ZonePolygonThumbnail({
  polygonPoints,
  bufferPolygonPoints,
  color = "#22c55e",
  imageUrl,
}: {
  polygonPoints?: Point[];
  bufferPolygonPoints?: Point[];
  color?: string;
  imageUrl?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = (canvas.width = canvas.clientWidth || 300);
    const h = (canvas.height = canvas.clientHeight || 120);

    const drawDefaultGrid = () => {
      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 20) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    };

    const drawPolygons = () => {
      // Outer 20m Perimeter Buffer Polygon (Dashed Line)
      if (bufferPolygonPoints && bufferPolygonPoints.length >= 3) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(bufferPolygonPoints[0].x * w, bufferPolygonPoints[0].y * h);
        for (let i = 1; i < bufferPolygonPoints.length; i++) {
          ctx.lineTo(bufferPolygonPoints[i].x * w, bufferPolygonPoints[i].y * h);
        }
        ctx.closePath();
        ctx.fillStyle = "rgba(245, 158, 11, 0.25)";
        ctx.fill();
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.restore();
      }

      // Primary Land Boundary Polygon (Solid Line)
      if (polygonPoints && polygonPoints.length >= 3) {
        ctx.beginPath();
        ctx.moveTo(polygonPoints[0].x * w, polygonPoints[0].y * h);
        for (let i = 1; i < polygonPoints.length; i++) {
          ctx.lineTo(polygonPoints[i].x * w, polygonPoints[i].y * h);
        }
        ctx.closePath();
        ctx.fillStyle = `${color}45`;
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Vertices
        polygonPoints.forEach((pt) => {
          ctx.beginPath();
          ctx.arc(pt.x * w, pt.y * h, 3, 0, Math.PI * 2);
          ctx.fillStyle = "#ffffff";
          ctx.fill();
        });
      } else {
        ctx.font = "11px sans-serif";
        ctx.fillStyle = "#71717a";
        ctx.fillText("No boundary polygon", 12, h / 2 + 4);
      }
    };

    if (imageUrl) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = imageUrl;
      img.onload = () => {
        ctx.drawImage(img, 0, 0, w, h);
        ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
        ctx.fillRect(0, 0, w, h);
        drawPolygons();
      };
      img.onerror = () => {
        drawDefaultGrid();
        drawPolygons();
      };
    } else {
      drawDefaultGrid();
      drawPolygons();
    }
  }, [polygonPoints, bufferPolygonPoints, color, imageUrl]);

  return <canvas ref={canvasRef} className="h-full w-full object-cover" />;
}

function BasicZoneDialog({
  open,
  onOpenChange,
  zone,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  zone: Zone;
  onSave: (z: Zone) => void;
}) {
  const [name, setName] = useState(zone.name);
  const [type, setType] = useState<Zone["type"]>(zone.type);
  const [sensors, setSensors] = useState(zone.sensorIds?.join(", ") || "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{zone.name ? "Edit zone" : "New basic zone"}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div>
            <Label htmlFor="zn">Zone name</Label>
            <Input
              id="zn"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as Zone["type"])}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="crop">Crop Protection</SelectItem>
                <SelectItem value="boundary">Perimeter Boundary</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="sensors">Sensor / camera IDs (comma-separated)</Label>
            <Input
              id="sensors"
              value={sensors}
              onChange={(e) => setSensors(e.target.value)}
              className="mt-1"
              placeholder="CAM-01, PIR-02"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="bg-brand-700 hover:bg-brand-500"
            onClick={() =>
              onSave({
                ...zone,
                name: name || "Untitled zone",
                type,
                sensorIds: sensors
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
