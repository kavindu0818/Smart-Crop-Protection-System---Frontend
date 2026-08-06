import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Camera,
  Plus,
  Pencil,
  Trash2,
  Video,
  Activity,
  Wifi,
  WifiOff,
  MapPin,
  Compass,
  Sliders,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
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
import {
  getStoredCameras,
  saveStoredCameras,
  getStoredZones,
  saveStoredZones,
  type CameraDevice,
  type Zone,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/cameras")({
  head: () => ({
    meta: [
      { title: "Camera Management — CropGuard" },
      {
        name: "description",
        content: "Register, manage, and assign cameras to monitored farm zones.",
      },
      { property: "og:title", content: "Camera Management — CropGuard" },
      { property: "og:description", content: "Configure IP cameras, RTSP streams, and USB webcams." },
    ],
  }),
  component: CamerasPage,
});

function CamerasPage() {
  const navigate = useNavigate();
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [editingCamera, setEditingCamera] = useState<CameraDevice | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    setCameras(getStoredCameras());
    setZones(getStoredZones());
  }, []);

  const persistCameras = (newCameras: CameraDevice[]) => {
    setCameras(newCameras);
    saveStoredCameras(newCameras);
  };

  const openNewCameraDialog = () => {
    setEditingCamera({
      id: `cam_${Date.now()}`,
      name: "",
      type: "ip_camera",
      status: "online",
      resolution: "1080p (1920x1080)",
      ipAddress: "192.168.1.100",
      fps: 30,
      fov: "110° Wide Angle",
      location: "Farm Perimeter",
      createdAt: new Date().toISOString(),
    });
    setDialogOpen(true);
  };

  const openEditCameraDialog = (cam: CameraDevice) => {
    setEditingCamera(cam);
    setDialogOpen(true);
  };

  const saveCamera = (cam: CameraDevice) => {
    const idx = cameras.findIndex((c) => c.id === cam.id);
    let next: CameraDevice[];
    if (idx >= 0) {
      next = [...cameras];
      next[idx] = cam;
    } else {
      next = [cam, ...cameras];
    }

    // Also update zone link if assigned
    if (cam.zoneId) {
      const updatedZones = zones.map((z) => {
        if (z.id === cam.zoneId) {
          return { ...z, cameraId: cam.id, cameraSource: cam.name };
        }
        return z;
      });
      setZones(updatedZones);
      saveStoredZones(updatedZones);
    }

    persistCameras(next);
    setDialogOpen(false);
    setEditingCamera(null);
  };

  const deleteCamera = (id: string) => {
    const next = cameras.filter((c) => c.id !== id);
    persistCameras(next);
  };

  const toggleStatus = (cam: CameraDevice) => {
    const nextStatus: CameraDevice["status"] =
      cam.status === "online" ? "offline" : "online";
    const updated = { ...cam, status: nextStatus };
    saveCamera(updated);
  };

  const handleConfigureBoundary = (cam: CameraDevice) => {
    // Navigate to /zones and open drawing studio for this camera's zone
    navigate({ to: "/zones" });
  };

  const totalOnline = cameras.filter((c) => c.status === "online").length;
  const totalUnassigned = cameras.filter((c) => !c.zoneId).length;

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-4 shadow-sm">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground">
            <Camera className="h-6 w-6 text-brand-500" /> Camera Management Module
          </h1>
          <p className="text-xs text-muted-foreground">
            Register IP cameras, RTSP streams, & webcams. Assign cameras to farm zones to draw boundary polygon alerts.
          </p>
        </div>
        <Button onClick={openNewCameraDialog} className="bg-brand-700 hover:bg-brand-500 shadow-sm">
          <Plus className="mr-1.5 h-4 w-4" /> Register New Camera
        </Button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Total Cameras</span>
            <Video className="h-4 w-4 text-brand-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">{cameras.length}</div>
          <p className="mt-1 text-[11px] text-muted-foreground">System Device Registry</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Active Streams</span>
            <Wifi className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {totalOnline} / {cameras.length}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Online & Streaming</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Unassigned Cameras</span>
            <AlertCircle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
            {totalUnassigned}
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">Needs Zone Linkage</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Default Laptop Cam</span>
            <CheckCircle2 className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-foreground">Device 0</div>
          <p className="mt-1 text-[11px] text-muted-foreground">Default System Hardware</p>
        </Card>
      </div>

      {/* Registered Cameras Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cameras.map((cam) => {
          const linkedZone = zones.find((z) => z.id === cam.zoneId || z.cameraId === cam.id);

          return (
            <Card key={cam.id} className="overflow-hidden p-0 transition-shadow hover:shadow-md">
              {/* Camera Live Feed Viewport Header */}
              <div className="relative aspect-video w-full bg-zinc-950">
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
                  <Video className={cn("h-8 w-8", cam.status === "online" ? "text-emerald-500" : "text-zinc-600")} />
                  <span className="text-xs font-mono text-zinc-300">
                    {cam.type === "default_webcam"
                      ? "Default System WebCam Stream"
                      : cam.ipAddress || "RTSP Stream Feed"}
                  </span>
                </div>

                {/* Status Badges */}
                <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm",
                      cam.status === "online" ? "bg-emerald-600" : "bg-zinc-600"
                    )}
                  >
                    {cam.status === "online" ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                    {cam.status}
                  </span>
                  <span className="rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur">
                    {cam.type.replace("_", " ").toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <span className="truncate text-base font-bold text-foreground">{cam.name}</span>
                </div>

                <div className="mt-1 text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-brand-500" />
                  <span>{cam.location || "Unspecified Location"}</span>
                </div>

                {/* Specifications List */}
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground border-t pt-2.5">
                  <span className="rounded bg-muted px-2 py-0.5 font-medium">{cam.resolution}</span>
                  <span className="rounded bg-muted px-2 py-0.5 font-medium">{cam.fps || 30} FPS</span>
                  <span className="rounded bg-muted px-2 py-0.5 font-medium">{cam.fov || "110° FOV"}</span>
                </div>

                {/* Zone Link Indicator */}
                <div className="mt-3 flex items-center justify-between rounded-lg bg-brand-500/10 p-2 text-xs">
                  <span className="font-semibold text-foreground">Linked Zone:</span>
                  {linkedZone ? (
                    <span className="font-bold text-brand-600 dark:text-brand-400 flex items-center gap-1">
                      <Compass className="h-3.5 w-3.5" /> {linkedZone.name}
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">Unassigned</span>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="mt-4 flex flex-col gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleConfigureBoundary(cam)}
                    className="w-full bg-brand-700 hover:bg-brand-500 text-xs"
                  >
                    <Compass className="mr-1.5 h-3.5 w-3.5" /> Configure Zone Boundary
                  </Button>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toggleStatus(cam)}
                      className="flex-1 text-xs"
                    >
                      <RefreshCw className="mr-1 h-3 w-3" /> Toggle Stream
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openEditCameraDialog(cam)}
                      className="flex-1 text-xs"
                    >
                      <Pencil className="mr-1 h-3 w-3" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deleteCamera(cam.id)}
                      className="text-xs text-status-critical hover:bg-status-critical/10"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Register / Edit Camera Dialog */}
      {dialogOpen && editingCamera && (
        <RegisterCameraDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          camera={editingCamera}
          zones={zones}
          onSave={saveCamera}
        />
      )}
    </div>
  );
}

function RegisterCameraDialog({
  open,
  onOpenChange,
  camera,
  zones,
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  camera: CameraDevice;
  zones: Zone[];
  onSave: (cam: CameraDevice) => void;
}) {
  const [name, setName] = useState(camera.name);
  const [type, setType] = useState<CameraDevice["type"]>(camera.type);
  const [ipAddress, setIpAddress] = useState(camera.ipAddress || "");
  const [resolution, setResolution] = useState(camera.resolution || "1080p (1920x1080)");
  const [zoneId, setZoneId] = useState(camera.zoneId || "");
  const [location, setLocation] = useState(camera.location || "");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{camera.name ? "Edit Camera Configuration" : "Register New Camera"}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3.5">
          <div>
            <Label htmlFor="cname">Camera Name</Label>
            <Input
              id="cname"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. North Field IP Camera 01"
              className="mt-1"
            />
          </div>

          <div>
            <Label>Camera Hardware Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as CameraDevice["type"])}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="default_webcam">Default System Camera (Webcam)</SelectItem>
                <SelectItem value="ip_camera">Network IP Camera (ONVIF)</SelectItem>
                <SelectItem value="rtsp_stream">RTSP Stream Feed</SelectItem>
                <SelectItem value="usb_camera">External USB Camera</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {type !== "default_webcam" && (
            <div>
              <Label htmlFor="ip">IP Address / RTSP Stream URL</Label>
              <Input
                id="ip"
                value={ipAddress}
                onChange={(e) => setIpAddress(e.target.value)}
                placeholder="192.168.1.101 or rtsp://admin:pass@..."
                className="mt-1"
              />
            </div>
          )}

          <div>
            <Label>Target Resolution</Label>
            <Select value={resolution} onValueChange={setResolution}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1080p (1920x1080)">1080p Full HD (1920x1080)</SelectItem>
                <SelectItem value="720p (1280x720)">720p HD (1280x720)</SelectItem>
                <SelectItem value="4K (3840x2160)">4K Ultra HD (3840x2160)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Assign to Monitored Zone</Label>
            <Select value={zoneId} onValueChange={setZoneId}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select target zone..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">-- Unassigned --</SelectItem>
                {zones.map((z) => (
                  <SelectItem key={z.id} value={z.id}>
                    {z.name} ({z.type})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="loc">Installation Location Notes</Label>
            <Input
              id="loc"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. North Boundary Pole A"
              className="mt-1"
            />
          </div>
        </div>

        <DialogFooter className="mt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="bg-brand-700 hover:bg-brand-500"
            onClick={() =>
              onSave({
                ...camera,
                name: name || "Untitled Camera",
                type,
                ipAddress,
                resolution,
                zoneId: zoneId || undefined,
                location,
              })
            }
          >
            Save Camera
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
