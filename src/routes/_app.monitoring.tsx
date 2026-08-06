import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, useRef } from "react";
import { Card } from "@/components/ui/card";
import { SeverityBadge } from "@/components/severity-badge";
import { Radio } from "lucide-react";
import {
  animalLabel,
  detections,
  severityFor,
  zones,
  zoneById,
  type AnimalClass,
  type Detection,
  getStoredCameras,
  getStoredZones,
} from "@/lib/mock-data";

const storedZones = typeof window !== "undefined" ? getStoredZones() : zones;

export const Route = createFileRoute("/_app/monitoring")({
  head: () => ({
    meta: [
      { title: "Live Monitoring — CropGuard" },
      { name: "description", content: "Real-time detection stream across all farm zones." },
      { property: "og:title", content: "Live Monitoring — CropGuard" },
      { property: "og:description", content: "Real-time detection stream across zones." },
    ],
  }),
  component: Monitoring,
});

const animalPool: AnimalClass[] = ["elephant", "wild_boar", "deer", "monkey", "bird", "human"];

function Monitoring() {
  const [feed, setFeed] = useState<Detection[]>(() => detections.slice(0, 8));
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const videoRef = useRef<HTMLVideoElement>(null);

  // Get camera for selected zone
  const selectedZone = zoneById(selectedZoneId);
  const camera = selectedZone ? getStoredCameras().find((c) => c.zoneId === selectedZone.id) : null;

  // Start webcam stream for default webcam cameras
  useEffect(() => {
    let stream: MediaStream | null = null;
    if (camera && camera.type === "default_webcam") {
      navigator.mediaDevices
        .getUserMedia({ video: true })
        .then((s) => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.play();
          }
        })
        .catch((err) => console.error("Failed to get webcam stream", err));
    } else if (camera && (camera.type === "ip_camera" || camera.type === "rtsp_stream")) {
      // For IP/RTSP cameras, set src to the provided URL (placeholder handling)
      if (videoRef.current && camera.ipAddress) {
        videoRef.current.src = camera.ipAddress;
        videoRef.current.play().catch(() => {});
      }
    } else {
      // No camera selected or unsupported type: stop any existing stream
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.srcObject = null;
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    }
    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [camera]);

  // Simulated live detection feed
  useEffect(() => {
    const t = setInterval(() => {
      const a = animalPool[Math.floor(Math.random() * animalPool.length)];
      const z = storedZones[Math.floor(Math.random() * storedZones.length)];
      const det: Detection = {
        id: `live-${Date.now()}`,
        zoneId: z.id,
        animalClass: a,
        confidence: Math.round((0.7 + Math.random() * 0.3) * 100) / 100,
        imageUrl: "",
        deterrentActivated: severityFor(a) !== "info",
        timestamp: new Date().toISOString(),
      };
      setFeed((prev) => [det, ...prev].slice(0, 25));
    }, 4000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex flex-col gap-4">
      {/* Zone selector */}
      <div className="flex items-center gap-2">
        <label className="text-sm font-medium text-foreground" htmlFor="zone-select">Select Zone:</label>
        <select
          id="zone-select"
          className="rounded border border-border bg-background px-2 py-1 text-sm"
          value={selectedZoneId}
          onChange={(e) => setSelectedZoneId(e.target.value)}
        >
          <option value="">-- None --</option>
          {storedZones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name} {z.cameraId ? '' : '(no camera)'}
            </option>
          ))}
        </select>
      </div>

      {/* Live video feed */}
      {camera && (
        <div className="relative aspect-video w-full max-w-2xl overflow-hidden rounded-lg shadow-lg" style={{ background: 'linear-gradient(135deg, #1e3a8a, #4f46e5)' }}>
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            muted
            playsInline
            controls={false}
          />
        </div>
      )}

      <Card className="p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Radio className="h-4 w-4 text-brand-500" />
          Live detection stream
          <span className="ml-auto text-xs font-normal text-muted-foreground">
            Auto-refresh every 4s
          </span>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {feed.map((d) => {
            const zone = zoneById(d.zoneId);
            const sev = severityFor(d.animalClass);
            return (
              <Card key={d.id} className="p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-base font-semibold text-foreground">
                        {animalLabel[d.animalClass]}
                      </span>
                      <SeverityBadge severity={sev} />
                    </div>
                    <div className="mt-1 truncate text-sm text-muted-foreground">
                      {zone?.name} · {zone?.type}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>Confidence: {(d.confidence * 100).toFixed(0)}%</span>
                      <span>{new Date(d.timestamp).toLocaleTimeString()}</span>
                      {d.deterrentActivated && (
                        <span className="font-medium text-brand-500">Deterrent activated</span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </Card>
    </div>
  );
}


