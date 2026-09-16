import { useEffect, useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { SeverityBadge } from "@/components/alerts/SeverityBadge";
import { Radio, RefreshCw } from "lucide-react";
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

export function MonitoringPage() {
  const [feed, setFeed] = useState<Detection[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedZoneId, setSelectedZoneId] = useState<string>("");
  const videoRef = useRef<HTMLVideoElement>(null);

  // Get camera for selected zone
  const selectedZone = zones.find((z) => z.id === selectedZoneId);
  const camera = selectedZone ? cameras.find((c) => c.zoneId === selectedZone.id) : null;

  // Start webcam stream for default webcam cameras
  useEffect(() => {
    const streamRef: { current: MediaStream | null } = { current: null };
    if (camera && camera.type === "default_webcam") {
      navigator.mediaDevices
        .getUserMedia({ video: true })
        .then((s) => {
          streamRef.current = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.play();
          }
        })
        .catch((err) => console.error("Failed to get webcam stream", err));
    } else if (camera && (camera.type === "ip_camera" || camera.type === "rtsp_stream")) {
      if (videoRef.current && camera.ipAddress) {
        videoRef.current.src = camera.ipAddress;
        videoRef.current.play().catch(() => {});
      }
    } else {
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }
    }
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t: MediaStreamTrack) => t.stop());
      }
    };
  }, [camera]);

  // Load initial backend detections and listen to real-time AI backend WebSocket
  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    Promise.all([
      fetchAllDetections(),
      fetchZonesFromBackend(),
      fetchCamerasFromBackend(),
    ]).then(([detData, zonesData, camerasData]) => {
      if (isMounted) {
        setFeed(detData.slice(0, 25));
        setZones(zonesData || []);
        setCameras(camerasData || []);
        
        if (zonesData && zonesData.length > 0) {
          setSelectedZoneId(zonesData[0].id);
        }
        
        setLoading(false);
      }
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
          <span className="flex h-2 w-2 rounded-full bg-status-success" />
          <span className="text-xs text-muted-foreground">WebSocket Connected</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Camera Selector and Video Player */}
        <Card className="p-4 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">Camera Feed</h3>
            <select
              className="rounded-md border border-border bg-background px-2.5 py-1 text-xs text-foreground focus:outline-none"
              value={selectedZoneId}
              onChange={(e) => setSelectedZoneId(e.target.value)}
            >
              <option value="">Select a zone camera...</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative aspect-video overflow-hidden rounded-lg bg-slate-900">
            {camera ? (
              camera.type === "phone_camera" || camera.type === "ip_camera" ? (
                <img
                  src={(camera.ipWebcamUrl || camera.ipAddress || "").replace(/\/+$/, "") + "/video"}
                  className="h-full w-full object-cover"
                  alt="Camera Live Feed"
                  onError={(e) => {
                    const el = e.currentTarget as HTMLImageElement;
                    if (!el.src.includes("shot.jpg")) {
                      el.src = (camera.ipWebcamUrl || camera.ipAddress || "").replace(/\/+$/, "") + "/shot.jpg";
                    }
                  }}
                />
              ) : (
                <video
                  ref={videoRef}
                  className="h-full w-full object-cover"
                  autoPlay
                  playsInline
                  muted
                />
              )
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-slate-400">
                <Radio className="h-8 w-8 animate-pulse text-brand-500" />
                <p className="text-xs">
                  {selectedZoneId
                    ? "No camera configured for this zone."
                    : "Select a zone to display video feed"}
                </p>
              </div>
            )}

            <div className="absolute top-3 left-3 flex items-center gap-2 rounded bg-black/60 px-2 py-1 text-xs text-white backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" />
              <span>LIVE</span>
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
