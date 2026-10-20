import { useEffect, useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SeverityBadge } from "@/components/alerts/SeverityBadge";
import { Radio, RefreshCw, Camera, Video, VideoOff, Wifi } from "lucide-react";
import { animalLabel, severityFor } from "@/lib/constants";
import {
  fetchAllDetections,
  subscribeToWebSocketDetections,
  fetchZonesFromBackend,
  fetchCamerasFromBackend,
  resolveZoneName,
  type Detection,
} from "@/lib/api";
import type { Zone, CameraDevice } from "@/lib/types";
import { getLiveVideoUrl, getSnapshotUrl } from "@/components/camera/CameraZoneDrawer";

export function MonitoringPage() {
  const [feed, setFeed] = useState<Detection[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected source identifier: "zone:<id>"
  const [selectedSource, setSelectedSource] = useState<string>("");

  // Webcam stream state
  const videoRef = useRef<HTMLVideoElement>(null);
  const [webcamLoading, setWebcamLoading] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [webcamKey, setWebcamKey] = useState(0);

  // Phone / IP stream state
  const [streamError, setStreamError] = useState(false);
  const [streamKey, setStreamKey] = useState(0);

  // Load initial backend detections, zones, and cameras
  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    Promise.all([
      fetchAllDetections(),
      fetchZonesFromBackend(),
      fetchCamerasFromBackend(),
    ]).then(([detData, zonesData, camerasData]) => {
      if (!isMounted) return;

      setFeed(detData.slice(0, 25));
      const loadedZones = zonesData || [];
      const loadedCameras = camerasData || [];
      setZones(loadedZones);
      setCameras(loadedCameras);

      // Auto-select first crop protection zone
      if (loadedZones.length > 0) {
        setSelectedSource(`zone:${loadedZones[0].id}`);
      }

      setLoading(false);
    });

    const unsubscribe = subscribeToWebSocketDetections((newDet) => {
      if (isMounted) {
        setFeed((prev) => [newDet, ...prev.filter((d) => d.id !== newDet.id)].slice(0, 25));
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, []);

  // Resolve the active camera / stream source
  const resolved = (() => {
    if (selectedSource === "webcam") {
      return {
        id: "webcam",
        name: "Built-in / USB Webcam",
        type: "default_webcam" as const,
        streamUrl: "",
        snapshotUrl: "",
        ip: "Integrated Device",
        status: "online",
      };
    }

    if (selectedSource.startsWith("cam:")) {
      const camId = selectedSource.replace("cam:", "");
      const cam = cameras.find((c) => c.id === camId);
      if (cam) {
        const rawUrl = cam.ipWebcamUrl || cam.ipAddress || "";
        return {
          id: cam.id,
          name: cam.name,
          type: cam.type,
          streamUrl: getLiveVideoUrl(rawUrl),
          snapshotUrl: getSnapshotUrl(rawUrl),
          ip: rawUrl || "Integrated Hardware",
          status: cam.status,
        };
      }
    }

    if (selectedSource.startsWith("zone:")) {
      const zoneId = selectedSource.replace("zone:", "");
      const z = zones.find((x) => x.id === zoneId);
      if (z) {
        const linkedCam = cameras.find((c) => c.id === z.cameraId || c.zoneId === z.id);
        if (linkedCam) {
          const rawUrl = linkedCam.ipWebcamUrl || linkedCam.ipAddress || z.ipWebcamUrl || z.cameraIp || "";
          return {
            id: linkedCam.id,
            name: `${z.name} · ${linkedCam.name}`,
            type: linkedCam.type,
            streamUrl: getLiveVideoUrl(rawUrl),
            snapshotUrl: getSnapshotUrl(rawUrl),
            ip: rawUrl || "Integrated Hardware",
            status: linkedCam.status,
          };
        }
        if (z.ipWebcamUrl || z.cameraIp) {
          const rawUrl = z.ipWebcamUrl || z.cameraIp || "";
          return {
            id: z.id,
            name: `${z.name} (Phone Camera)`,
            type: "phone_camera" as const,
            streamUrl: getLiveVideoUrl(rawUrl),
            snapshotUrl: getSnapshotUrl(rawUrl),
            ip: rawUrl,
            status: "online",
          };
        }
        if (z.imageUrl) {
          return {
            id: z.id,
            name: `${z.name} (Base Image)`,
            type: "image" as const,
            streamUrl: z.imageUrl,
            snapshotUrl: z.imageUrl,
            ip: "Static Field Image",
            status: "online",
          };
        }
      }
    }

    // Fallback if cameras exist
    if (cameras.length > 0) {
      const cam = cameras[0];
      const rawUrl = cam.ipWebcamUrl || cam.ipAddress || "";
      return {
        id: cam.id,
        name: cam.name,
        type: cam.type,
        streamUrl: getLiveVideoUrl(rawUrl),
        snapshotUrl: getSnapshotUrl(rawUrl),
        ip: rawUrl || "Integrated Hardware",
        status: cam.status,
      };
    }

    return {
      id: "webcam",
      name: "Default System Webcam",
      type: "default_webcam" as const,
      streamUrl: "",
      snapshotUrl: "",
      ip: "Integrated Device",
      status: "online",
    };
  })();

  // Handle webcam video stream lifecycle for default_webcam
  useEffect(() => {
    let activeStream: MediaStream | null = null;
    let isCancelled = false;

    if (resolved.type === "default_webcam") {
      setWebcamLoading(true);
      setWebcamError(null);

      navigator.mediaDevices
        .getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        .then((s) => {
          if (isCancelled) {
            s.getTracks().forEach((t) => t.stop());
            return;
          }
          activeStream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.play().catch(() => {});
          }
          setWebcamLoading(false);
        })
        .catch((err) => {
          console.error("Webcam stream access failed:", err);
          if (!isCancelled) {
            setWebcamError(
              "Could not access camera device. Please ensure camera permissions are allowed in your browser.",
            );
            setWebcamLoading(false);
          }
        });
    } else {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }
    }

    return () => {
      isCancelled = true;
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [resolved.type, resolved.id, webcamKey]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">Real-time Feed</h2>
          <p className="text-xs text-muted-foreground">
            Live stream from backend AI model & cameras
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-status-success animate-pulse" />
          <span className="text-xs text-muted-foreground">WebSocket Connected</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Camera Selector and Video Player */}
        <Card className="p-4 lg:col-span-2 flex flex-col justify-between">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              <h3 className="text-sm font-semibold text-foreground">Live Camera Feed</h3>
              {resolved.ip && (
                <span className="rounded bg-muted px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                  {resolved.ip}
                </span>
              )}
            </div>

            <select
              className="rounded-md border border-border bg-background px-3 py-1.5 text-xs text-foreground focus:outline-none font-medium cursor-pointer shadow-sm"
              value={selectedSource}
              onChange={(e) => {
                setSelectedSource(e.target.value);
                setStreamError(false);
                setWebcamError(null);
                setStreamKey((k) => k + 1);
              }}
            >
              <optgroup label="Crop Protection Zone">
                {zones.map((z) => (
                  <option key={`zone:${z.id}`} value={`zone:${z.id}`}>
                    🌾 {z.name}
                  </option>
                ))}
              </optgroup>
              {zones.length === 0 && (
                <option value="">No Crop Protection Zone Available</option>
              )}
            </select>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-black shadow-inner flex items-center justify-center">
            {resolved.type === "default_webcam" ? (
              <>
                <video
                  ref={videoRef}
                  className="h-full w-full object-contain"
                  autoPlay
                  playsInline
                  muted
                />
                {webcamLoading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-white z-10">
                    <RefreshCw className="h-6 w-6 animate-spin text-emerald-500" />
                    <span className="text-xs font-medium">Opening camera device...</span>
                  </div>
                )}
                {webcamError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/90 p-6 text-center text-white z-10">
                    <VideoOff className="h-10 w-10 text-red-500" />
                    <p className="text-sm font-semibold">Camera Access Error</p>
                    <p className="text-xs text-zinc-300 max-w-sm">{webcamError}</p>
                    <Button
                      size="sm"
                      onClick={() => setWebcamKey((k) => k + 1)}
                      className="bg-brand-600 hover:bg-brand-500 text-white text-xs mt-1"
                    >
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry Camera Access
                    </Button>
                  </div>
                )}
              </>
            ) : resolved.type === "phone_camera" || resolved.type === "ip_camera" ? (
              <>
                {resolved.streamUrl ? (
                  <>
                    <img
                      key={`monitor-img-${streamKey}-${resolved.id}-${resolved.streamUrl}`}
                      src={streamError ? resolved.snapshotUrl : resolved.streamUrl}
                      alt={resolved.name}
                      className="h-full w-full object-contain select-none"
                      onLoad={() => setStreamError(false)}
                      onError={(e) => {
                        const el = e.currentTarget as HTMLImageElement;
                        if (!streamError && resolved.snapshotUrl && !el.src.includes("shot.jpg")) {
                          setStreamError(true);
                          el.src = resolved.snapshotUrl;
                        } else {
                          setStreamError(true);
                        }
                      }}
                    />
                    {streamError && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/90 p-6 text-center text-white z-10">
                        <span className="text-4xl">⚠️</span>
                        <p className="text-sm font-semibold text-amber-400">
                          Cannot connect to live stream for {resolved.name}
                        </p>
                        <p className="font-mono text-xs text-zinc-300 bg-zinc-900 px-3 py-1.5 rounded border border-zinc-700">
                          {resolved.ip}
                        </p>
                        <p className="text-xs text-zinc-400 max-w-sm">
                          Make sure the IP Webcam app is running on your phone, server is started, and both devices are on the same Wi-Fi.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setStreamError(false);
                              setStreamKey((k) => k + 1);
                            }}
                            className="bg-zinc-800 text-white hover:bg-zinc-700 border-zinc-600 text-xs"
                          >
                            <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Retry Stream
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center gap-2 text-zinc-400 p-6 text-center">
                    <Radio className="h-8 w-8 text-brand-500 animate-pulse" />
                    <p className="text-sm text-white">No stream URL found</p>
                    <p className="text-xs text-zinc-400">Configure this camera's IP in Camera Management</p>
                  </div>
                )}
              </>
            ) : resolved.type === "image" ? (
              <img
                src={resolved.streamUrl}
                alt={resolved.name}
                className="h-full w-full object-contain select-none"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
                <Radio className="h-8 w-8 animate-pulse text-brand-500" />
                <p className="text-xs">Select a camera to start live stream</p>
              </div>
            )}

            <div className="absolute top-3 left-3 flex items-center gap-2 rounded bg-black/70 px-2.5 py-1 text-xs text-white backdrop-blur z-20">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
              <span className="font-semibold">LIVE</span>
              <span className="text-zinc-400 font-mono text-[10px]">· {resolved.name}</span>
            </div>
          </div>
        </Card>

        {/* Live Detection Stream */}
        <Card className="flex flex-col p-4">
          <h3 className="mb-2 text-sm font-semibold text-foreground">Detections Stream</h3>
          <p className="mb-3 text-xs text-muted-foreground">Live backend animal detections</p>

          <div className="-mx-2 flex-1 overflow-y-auto max-h-[440px]">
            {loading ? (
              <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> Fetching stream...
              </div>
            ) : feed.length === 0 ? (
              <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">
                No detections received from backend AI yet.
              </div>
            ) : (
              <ul className="flex flex-col gap-2.5 px-2">
                {feed.map((det) => {
                  const zone = zones.find((z) => z.id === det.zoneId || z.id === det.zoneName);
                  const displayZoneName = (zone ? zone.name : null) || resolveZoneName(det.zoneName || det.zoneId);
                  const sev = severityFor(det.animalClass);
                  return (
                    <li
                      key={det.id}
                      className="flex items-center gap-3 rounded-lg border border-border bg-white p-2.5 shadow-sm"
                    >
                      <img
                        src={det.imageUrl}
                        alt={det.animalName}
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (det.animalClass === "elephant") {
                            target.src = "/images/elephant.jpg";
                          }
                        }}
                        className="h-12 w-12 rounded-md object-cover border border-slate-100 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {det.animalName || animalLabel[det.animalClass] || det.animalClass}
                          </span>
                          <SeverityBadge severity={sev} />
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {displayZoneName} · {Math.round(det.confidence * 100)}% confidence
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {new Date(det.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
