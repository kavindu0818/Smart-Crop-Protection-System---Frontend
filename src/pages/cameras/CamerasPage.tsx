import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  Camera,
  Plus,
  Pencil,
  Trash2,
  Video,
  Wifi,
  WifiOff,
  MapPin,
  Compass,
  CheckCircle2,
  AlertCircle,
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
import { cn } from "@/lib/utils";
import {
  fetchCamerasFromBackend,
  saveCameraToBackend,
  deleteCameraFromBackend,
} from "@/lib/api";
import type { CameraDevice } from "@/lib/types";

export function CamerasPage() {
  const navigate = useNavigate();
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [editingCamera, setEditingCamera] = useState<CameraDevice | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    fetchCamerasFromBackend().then((data) => {
      if (data) setCameras(data);
    });
  }, []);

  const openNewCameraDialog = () => {
    setEditingCamera({
      id: `cam_${Date.now()}`,
      name: "",
      type: "phone_camera",
      status: "online",
      resolution: "720p (1280x720)",
      ipAddress: "",
      ipWebcamUrl: "",
      fps: 15,
      fov: "90° Wide Angle",
      location: "",
      createdAt: new Date().toISOString(),
    });
    setDialogOpen(true);
  };

  const openEditCameraDialog = (cam: CameraDevice) => {
    setEditingCamera(cam);
    setDialogOpen(true);
  };

  const saveCamera = async (cam: CameraDevice) => {
    const idx = cameras.findIndex((c) => c.id === cam.id);
    let next: CameraDevice[];
    if (idx >= 0) {
      next = [...cameras];
      next[idx] = cam;
    } else {
      next = [cam, ...cameras];
    }

    setCameras(next);
    setDialogOpen(false);
    setEditingCamera(null);

    try {
      await saveCameraToBackend(cam);
    } catch (err) {
      console.error(err);
    }
  };

  const deleteCamera = async (id: string) => {
    const next = cameras.filter((c) => c.id !== id);
    setCameras(next);
    try {
      await deleteCameraFromBackend(id);
    } catch (err) {
      console.error(err);
    }
  };

  const toggleStatus = (cam: CameraDevice) => {
    const nextStatus: CameraDevice["status"] = cam.status === "online" ? "offline" : "online";
    const updated = { ...cam, status: nextStatus };
    saveCamera(updated);
  };

  const handleConfigureBoundary = () => {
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
            Register IP cameras, RTSP streams, & webcams. Assign cameras to farm zones to draw
            boundary polygon alerts.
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
          // Zone name isn't available here (zones not loaded in camera management);
          // zone linking is managed from Zone Management page.
          const linkedZoneId = cam.zoneId;

          return (
            <Card key={cam.id} className="overflow-hidden p-0 transition-shadow hover:shadow-md">
              {/* Camera Live Feed Viewport Header */}
              <div className="relative aspect-video w-full bg-zinc-950">
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-4 text-center">
                  {cam.type === "phone_camera" && cam.ipWebcamUrl ? (
                    <img
                      src={`${cam.ipWebcamUrl}${cam.ipWebcamUrl.endsWith("/") ? "" : "/"}video`}
                      alt="Phone Camera Live Preview"
                      className="h-full w-full object-contain"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <>
                      <Video
                        className={cn(
                          "h-8 w-8",
                          cam.status === "online" ? "text-emerald-500" : "text-zinc-600",
                        )}
                      />
                      <span className="text-xs font-mono text-zinc-300">
                        {cam.type === "default_webcam"
                          ? "Default System WebCam Stream"
                          : cam.ipWebcamUrl || cam.ipAddress || "RTSP Stream Feed"}
                      </span>
                    </>
                  )}
                </div>

                {/* Status Badges */}
                <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm",
                      cam.status === "online" ? "bg-emerald-600" : "bg-zinc-600",
                    )}
                  >
                    {cam.status === "online" ? (
                      <Wifi className="h-3 w-3" />
                    ) : (
                      <WifiOff className="h-3 w-3" />
                    )}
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
                  <span className="rounded bg-muted px-2 py-0.5 font-medium">
                    {cam.fps || 30} FPS
                  </span>
                  <span className="rounded bg-muted px-2 py-0.5 font-medium">
                    {cam.fov || "110° FOV"}
                  </span>
                </div>

                {/* Zone Link Indicator */}
                <div className="mt-3 flex items-center justify-between rounded-lg bg-brand-500/10 p-2 text-xs">
                  <span className="font-semibold text-foreground">Linked Zone:</span>
                  {linkedZoneId ? (
                    <span className="font-bold text-brand-600 dark:text-brand-400 flex items-center gap-1">
                      <Compass className="h-3.5 w-3.5" /> Zone Assigned
                    </span>
                  ) : (
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      Unassigned
                    </span>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="mt-4 flex flex-col gap-2">
                  <Button
                    size="sm"
                    onClick={handleConfigureBoundary}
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
  onSave,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  camera: CameraDevice;
  onSave: (cam: CameraDevice) => void;
}) {
  const [name, setName] = useState(camera.name);
  const [type, setType] = useState<CameraDevice["type"]>(camera.type);
  const [ipAddress, setIpAddress] = useState(camera.ipAddress || "");
  const [ipWebcamUrl, setIpWebcamUrl] = useState(camera.ipWebcamUrl || "");
  const [resolution, setResolution] = useState(camera.resolution || "720p (1280x720)");
  const [location, setLocation] = useState(camera.location || "");
  const [previewError, setPreviewError] = useState(false);

  // Build the full IP Webcam base URL (strip trailing slash)
  const normalizedUrl = ipWebcamUrl.trim().replace(/\/+$/, "");
  const mjpegUrl = normalizedUrl ? `${normalizedUrl}/video` : "";
  const shotUrl = normalizedUrl ? `${normalizedUrl}/shot.jpg` : "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg flex flex-col max-h-[90vh]">
        <DialogHeader className="shrink-0">
          <DialogTitle>
            {camera.name ? "Edit Camera Configuration" : "Register New Camera"}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-3.5 overflow-y-auto pr-1 flex-1">
          <div>
            <Label htmlFor="cname">Camera Name</Label>
            <Input
              id="cname"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Phone Camera — North Field"
              className="mt-1"
            />
          </div>

          <div>
            <Label>Camera Hardware Type</Label>
            <Select value={type} onValueChange={(v) => {
              setType(v as CameraDevice["type"]);
              setPreviewError(false);
            }}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="phone_camera">📱 Phone Camera (IP Webcam App)</SelectItem>
                <SelectItem value="default_webcam">💻 Default System Camera (Webcam)</SelectItem>
                <SelectItem value="ip_camera">🌐 Network IP Camera (ONVIF)</SelectItem>
                <SelectItem value="rtsp_stream">📡 RTSP Stream Feed</SelectItem>
                <SelectItem value="usb_camera">🔌 External USB Camera</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* IP Webcam Phone Camera — dedicated URL field */}
          {type === "phone_camera" && (
            <div className="rounded-lg border border-brand-200 bg-brand-50 p-3.5 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">📱</span>
                <div>
                  <p className="text-xs font-semibold text-brand-900">IP Webcam App Setup</p>
                  <p className="text-[11px] text-muted-foreground">
                    Open IP Webcam on your phone → tap <strong>Start Server</strong>. Enter the URL shown on screen below.
                  </p>
                </div>
              </div>
              <div>
                <Label htmlFor="ipwc">IP Webcam Server URL</Label>
                <Input
                  id="ipwc"
                  value={ipWebcamUrl}
                  onChange={(e) => {
                    setIpWebcamUrl(e.target.value);
                    setPreviewError(false);
                  }}
                  placeholder="http://192.168.1.x:8080"
                  className="mt-1 font-mono text-sm"
                />
                <p className="mt-1 text-[10px] text-muted-foreground">
                  e.g. <code className="rounded bg-muted px-1 py-0.5">http://192.168.1.105:8080</code> (same Wi-Fi network required)
                </p>
              </div>

              {/* Live MJPEG preview */}
              {mjpegUrl && (
                <div className="rounded-md overflow-hidden border bg-zinc-950 aspect-video relative">
                  {previewError ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white text-center p-4">
                      <span className="text-2xl">⚠️</span>
                      <p className="text-xs font-medium">Cannot connect to IP Webcam.</p>
                      <p className="text-[10px] text-zinc-400">Make sure the app is running and the URL is correct.</p>
                    </div>
                  ) : (
                    <img
                      src={mjpegUrl}
                      alt="Phone Camera Live Stream"
                      className="h-full w-full object-contain"
                      onError={() => {
                        // Fallback: try shot.jpg
                        if (!previewError) setPreviewError(true);
                      }}
                    />
                  )}
                  <span className="absolute top-2 left-2 rounded bg-black/70 px-2 py-0.5 text-[10px] text-white font-semibold">
                    LIVE — {normalizedUrl}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Non-phone camera IP field */}
          {type !== "default_webcam" && type !== "phone_camera" && (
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
            <Label htmlFor="loc">Installation Location Notes</Label>
            <Input
              id="loc"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. North Field — mounted on bamboo pole"
              className="mt-1"
            />
          </div>
        </div>

        <DialogFooter className="mt-2 shrink-0 border-t pt-3">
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
                ipAddress: type === "phone_camera" ? normalizedUrl : ipAddress,
                ipWebcamUrl: type === "phone_camera" ? normalizedUrl : undefined,
                resolution,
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
