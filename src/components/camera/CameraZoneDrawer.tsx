import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  RotateCcw,
  Check,
  Eye,
  ShieldAlert,
  Sliders,
  Trash2,
  Layers,
  Activity,
  VideoOff,
  Sparkles,
  Maximize,
  Compass,
  RefreshCw,
  Image as ImageIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Point, Zone, CameraDevice } from "@/lib/types";
import { generateOffsetPolygon } from "@/lib/polygon-offset";
import { cn } from "@/lib/utils";

/** Clean base stream URL (strips trailing slashes, /video, /shot.jpg and adds http:// if protocol omitted) */
export function cleanStreamBaseUrl(rawUrl: string): string {
  let cleaned = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  if (!/^https?:\/\//i.test(cleaned) && !/^rtsp:\/\//i.test(cleaned) && !cleaned.startsWith("/")) {
    cleaned = `http://${cleaned}`;
  }
  if (cleaned.toLowerCase().endsWith("/video")) {
    cleaned = cleaned.slice(0, -6).replace(/\/+$/, "");
  } else if (cleaned.toLowerCase().endsWith("/shot.jpg")) {
    cleaned = cleaned.slice(0, -9).replace(/\/+$/, "");
  }
  return cleaned;
}

/** Returns the live video stream URL (MJPEG /video endpoint or direct video stream) */
export function getLiveVideoUrl(rawUrl: string): string {
  let cleaned = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  if (!/^https?:\/\//i.test(cleaned) && !/^rtsp:\/\//i.test(cleaned) && !cleaned.startsWith("/")) {
    cleaned = `http://${cleaned}`;
  }
  if (/\.(mjpg|mjpeg|cgi|mp4|webm)/i.test(cleaned)) {
    return cleaned;
  }
  if (cleaned.toLowerCase().endsWith("/video")) {
    return cleaned;
  }
  if (cleaned.toLowerCase().endsWith("/shot.jpg")) {
    cleaned = cleaned.slice(0, -9).replace(/\/+$/, "");
  }
  return `${cleaned}/video`;
}

/** Returns the snapshot URL (/shot.jpg) */
export function getSnapshotUrl(rawUrl: string): string {
  const base = cleanStreamBaseUrl(rawUrl);
  if (!base) return "";
  return `${base}/shot.jpg`;
}

export interface CameraZoneDrawerProps {
  initialZone?: Zone | null;
  onSave: (zone: Zone) => void;
  onCancel: () => void;
  defaultImageUrl?: string;
  /** Pre-fill the IP Webcam URL from a registered phone camera device */
  ipWebcamUrl?: string;
  /** List of registered cameras from the backend, for the camera picker dropdown */
  cameras?: CameraDevice[];
}

export function CameraZoneDrawer({
  initialZone,
  onSave,
  onCancel,
  defaultImageUrl = "/images/zone.jpg",
  ipWebcamUrl: propIpWebcamUrl = "",
  cameras = [],
}: CameraZoneDrawerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Resolve initial camera associated with this zone
  const resolveAssociatedCameraId = (): string => {
    if (initialZone?.cameraId) return initialZone.cameraId;
    if (initialZone?.id && cameras.length > 0) {
      const match = cameras.find((c) => c.zoneId === initialZone.id);
      if (match) return match.id;
    }
    return "";
  };

  const initialCamId = resolveAssociatedCameraId();
  const initialCam = cameras.find((c) => c.id === initialCamId);

  // Auto-resolved IP / stream URL from zone or associated camera
  const initialIpUrl =
    initialZone?.ipWebcamUrl ||
    initialZone?.cameraIp ||
    initialCam?.ipWebcamUrl ||
    initialCam?.ipAddress ||
    propIpWebcamUrl ||
    "";

  // IP Webcam URL (auto-filled from camera_devices or initialZone)
  const [ipWebcamUrlInput, setIpWebcamUrlInput] = useState(() => cleanStreamBaseUrl(initialIpUrl));

  // Stream status tracking
  const [streamLoading, setStreamLoading] = useState(false);
  const [streamError, setStreamError] = useState(false);
  const [streamKey, setStreamKey] = useState(0);

  // Selected camera from the registered cameras list
  const [selectedCameraId, setSelectedCameraId] = useState<string>(initialCamId);

  // Source Mode:
  //   "image"     — draw on static base zone image
  //   "camera"    — draw on live laptop/USB webcam feed
  //   "ip_webcam" — draw on phone IP Webcam MJPEG stream (auto-set when phone camera selected)
  const [sourceMode, setSourceMode] = useState<"camera" | "image" | "ip_webcam">(() => {
    if (initialCam?.type === "phone_camera" || initialCam?.type === "ip_camera" || initialCam?.type === "rtsp_stream" || initialIpUrl) {
      return "ip_webcam";
    }
    if (initialCam?.type === "default_webcam") {
      return "camera";
    }
    return "image";
  });

  // Automatically sync and activate the camera associated with this zone
  useEffect(() => {
    const camId =
      initialZone?.cameraId ||
      (initialZone?.id ? cameras.find((c) => c.zoneId === initialZone.id)?.id : "") ||
      "";

    if (camId) {
      setSelectedCameraId(camId);
      const cam = cameras.find((c) => c.id === camId);
      const url =
        initialZone?.ipWebcamUrl ||
        initialZone?.cameraIp ||
        cam?.ipWebcamUrl ||
        cam?.ipAddress ||
        "";

      if (url) {
        setIpWebcamUrlInput(cleanStreamBaseUrl(url));
      }

      if (cam?.type === "phone_camera" || cam?.type === "ip_camera" || cam?.type === "rtsp_stream" || url) {
        setSourceMode("ip_webcam");
        stopCamera();
        setStreamError(false);
        setStreamLoading(true);
        setStreamKey((k) => k + 1);
      } else if (cam?.type === "default_webcam") {
        setSourceMode("camera");
        startCamera();
      }
    }
  }, [initialZone, cameras]);

  /** When user picks a camera from the dropdown, auto-fill IP and switch source mode */
  const handleCameraSelect = (camId: string) => {
    setSelectedCameraId(camId);
    setStreamError(false);
    if (!camId) {
      return;
    }
    const cam = cameras.find((c) => c.id === camId);
    if (!cam) return;

    const rawUrl = cam.ipWebcamUrl || cam.ipAddress || "";
    const cleanUrl = cleanStreamBaseUrl(rawUrl);

    if (cam.type === "phone_camera") {
      // Phone camera — auto-switch to IP Webcam live stream mode for live boundary drawing
      setIpWebcamUrlInput(cleanUrl || rawUrl);
      setSourceMode("ip_webcam");
      stopCamera();
      setStreamLoading(true);
      setStreamKey((k) => k + 1);
    } else if (cam.type === "default_webcam") {
      // Built-in / USB webcam — use the browser getUserMedia stream
      setSourceMode("camera");
      startCamera();
    } else {
      // ip_camera, rtsp_stream, usb_camera — use IP Webcam stream if URL available
      if (cleanUrl) {
        setIpWebcamUrlInput(cleanUrl);
        setSourceMode("ip_webcam");
        stopCamera();
        setStreamLoading(true);
        setStreamKey((k) => k + 1);
      } else {
        setSourceMode("camera");
        startCamera();
      }
    }
  };
  const [imageUrl, setImageUrl] = useState<string>(
    initialZone?.imageUrl || defaultImageUrl || "/images/zone.jpg",
  );

  // Form Metadata State
  const [name, setName] = useState(
    initialZone?.name || (initialZone?.imageUrl ? "Base Crop Zone" : "New Camera Zone"),
  );
  const [type, setType] = useState<Zone["type"]>(initialZone?.type || "boundary");
  const [color, setColor] = useState(
    initialZone?.color || (initialZone?.type === "boundary" ? "#ef4444" : "#22c55e"),
  );
  const [sensitivity, setSensitivity] = useState(initialZone?.sensitivity || 50);

  // 20-Meter Auto Offset Outer Boundary State
  const [enableBuffer, setEnableBuffer] = useState(
    initialZone?.enableBufferZone !== undefined ? initialZone.enableBufferZone : true,
  );
  const [bufferDistance, setBufferDistance] = useState(initialZone?.bufferDistanceMeters || 20);

  // Primary Land Boundary Polygon Vertices (Normalized 0..1)
  const [points, setPoints] = useState<Point[]>(
    initialZone?.polygonPoints && initialZone.polygonPoints.length >= 3
      ? initialZone.polygonPoints
      : [
          { x: 0.25, y: 0.25 },
          { x: 0.75, y: 0.25 },
          { x: 0.75, y: 0.75 },
          { x: 0.25, y: 0.75 },
        ],
  );

  // Auto-calculated 20m outer offset polygon points
  const bufferPoints =
    enableBuffer && points.length >= 3 ? generateOffsetPolygon(points, bufferDistance) : [];

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"feed" | "mask" | "motion">(viewModeDefault());
  const [intrusionAlert, setIntrusionAlert] = useState<"none" | "warning" | "critical">("none");

  function viewModeDefault(): "feed" | "mask" | "motion" {
    return "feed";
  }

  // Synchronous Refs for smooth non-blocking canvas loop
  const pointsRef = useRef<Point[]>(points);
  const bufferPointsRef = useRef<Point[]>(bufferPoints);
  const colorRef = useRef<string>(color);
  const sensitivityRef = useRef<number>(sensitivity);
  const viewModeRef = useRef<"feed" | "mask" | "motion">(viewMode);
  const draggedIdxRef = useRef<number | null>(draggedIdx);
  const hoveredIdxRef = useRef<number | null>(hoveredIdx);
  const intrusionAlertRef = useRef<"none" | "warning" | "critical">("none");
  const sourceModeRef = useRef<"camera" | "image" | "ip_webcam">(sourceMode);
  const cameraActiveRef = useRef<boolean>(cameraActive);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const prevImageDataRef = useRef<ImageData | null>(null);
  const animFrameIdRef = useRef<number | null>(null);
  const frameCountRef = useRef<number>(0);

  // Keep refs in sync with state
  useEffect(() => {
    pointsRef.current = points;
  }, [points]);
  useEffect(() => {
    bufferPointsRef.current = bufferPoints;
  }, [bufferPoints]);
  useEffect(() => {
    colorRef.current = color;
  }, [color]);
  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);
  useEffect(() => {
    viewModeRef.current = viewMode;
  }, [viewMode]);
  useEffect(() => {
    draggedIdxRef.current = draggedIdx;
  }, [draggedIdx]);
  useEffect(() => {
    hoveredIdxRef.current = hoveredIdx;
  }, [hoveredIdx]);
  useEffect(() => {
    sourceModeRef.current = sourceMode;
  }, [sourceMode]);
  useEffect(() => {
    cameraActiveRef.current = cameraActive;
  }, [cameraActive]);

  // Point-in-polygon algorithm for dual-zone intrusion check
  const isPointInPolygon = (pt: Point, poly: Point[]): boolean => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x,
        yi = poly[i].y;
      const xj = poly[j].x,
        yj = poly[j].y;
      const intersect =
        yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  // Safe Camera Stream Inquirer
  const startCamera = async () => {
    try {
      setCameraError(null);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);
    } catch (err: unknown) {
      console.error("Camera Initialization Error:", err);
      setCameraError("Camera permission denied or camera device is busy.");
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (sourceMode === "camera") {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [sourceMode]);

  // Render Loop for Dual Polygon Boundaries (Land + Auto 20m Outer Offset)
  useEffect(() => {
    const renderOverlay = () => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas) {
        animFrameIdRef.current = requestAnimationFrame(renderOverlay);
        return;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        animFrameIdRef.current = requestAnimationFrame(renderOverlay);
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const w = (canvas.width = rect.width || 640);
      const h = (canvas.height = rect.height || 360);

      ctx.clearRect(0, 0, w, h);

      const pts = pointsRef.current;
      const bPts = bufferPointsRef.current;
      const mode = viewModeRef.current;
      const curColor = colorRef.current;
      const sens = sensitivityRef.current;

      // 1. Dual-Zone CV Motion Differencing (Camera mode only)
      frameCountRef.current++;
      if (
        sourceModeRef.current === "camera" &&
        cameraActiveRef.current &&
        video &&
        (mode === "motion" || mode === "mask") &&
        pts.length >= 3 &&
        video.readyState >= 2 &&
        video.videoWidth > 0 &&
        frameCountRef.current % 4 === 0
      ) {
        try {
          if (!offscreenCanvasRef.current) {
            offscreenCanvasRef.current = document.createElement("canvas");
          }
          const offCanvas = offscreenCanvasRef.current;
          const procW = 160;
          const procH = 90;
          offCanvas.width = procW;
          offCanvas.height = procH;

          const offCtx = offCanvas.getContext("2d", { willReadFrequently: true });
          if (offCtx) {
            offCtx.drawImage(video, 0, 0, procW, procH);
            const currData = offCtx.getImageData(0, 0, procW, procH);

            let landIntrusion = false;
            let bufferIntrusion = false;

            if (prevImageDataRef.current) {
              const curr = currData.data;
              const prev = prevImageDataRef.current.data;
              const threshold = 110 - sens;

              for (let py = 0; py < procH; py += 3) {
                for (let px = 0; px < procW; px += 3) {
                  const normPt = { x: px / procW, y: py / procH };
                  const inLand = isPointInPolygon(normPt, pts);
                  const inBuffer = bPts.length >= 3 && isPointInPolygon(normPt, bPts);

                  if (inLand || inBuffer) {
                    const idx = (py * procW + px) * 4;
                    const diff =
                      (Math.abs(curr[idx] - prev[idx]) +
                        Math.abs(curr[idx + 1] - prev[idx + 1]) +
                        Math.abs(curr[idx + 2] - prev[idx + 2])) /
                      3;

                    if (diff > threshold) {
                      if (inLand) landIntrusion = true;
                      else if (inBuffer) bufferIntrusion = true;

                      ctx.fillStyle = inLand
                        ? "rgba(239, 68, 68, 0.95)"
                        : "rgba(245, 158, 11, 0.95)";
                      ctx.beginPath();
                      ctx.arc(normPt.x * w, normPt.y * h, 4, 0, Math.PI * 2);
                      ctx.fill();
                    }
                  }
                }
              }
            }
            prevImageDataRef.current = currData;

            const statusLevel = landIntrusion ? "critical" : bufferIntrusion ? "warning" : "none";
            if (intrusionAlertRef.current !== statusLevel) {
              intrusionAlertRef.current = statusLevel;
              setIntrusionAlert(statusLevel);
            }
          }
        } catch (e) {
          // ignore
        }
      }

      // 2. Binary Mask View Mode
      if (mode === "mask" && pts.length >= 3) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
        ctx.fillRect(0, 0, w, h);

        // Fill 20m buffer mask in dark grey
        if (bPts.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(bPts[0].x * w, bPts[0].y * h);
          for (let i = 1; i < bPts.length; i++) ctx.lineTo(bPts[i].x * w, bPts[i].y * h);
          ctx.closePath();
          ctx.fillStyle = "#475569";
          ctx.fill();
        }

        // Fill Primary land boundary mask in bright white
        ctx.beginPath();
        ctx.moveTo(pts[0].x * w, pts[0].y * h);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x * w, pts[i].y * h);
        ctx.closePath();
        ctx.fillStyle = "#ffffff";
        ctx.fill();

        ctx.font = "bold 13px sans-serif";
        ctx.fillStyle = "#22c55e";
        ctx.fillText("OPENCV DUAL POLYGON MASK (LAND + 20M OUTER BUFFER)", 16, 26);
      }

      // 3. Render Dual Boundary Polygons (Land Boundary + Auto 20m Outer Boundary)
      if (pts.length > 0 && mode !== "mask") {
        if (bPts.length >= 3) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(bPts[0].x * w, bPts[0].y * h);
          for (let i = 1; i < bPts.length; i++) {
            ctx.lineTo(bPts[i].x * w, bPts[i].y * h);
          }
          ctx.closePath();
          ctx.fillStyle =
            intrusionAlertRef.current === "warning"
              ? "rgba(245, 158, 11, 0.3)"
              : "rgba(245, 158, 11, 0.12)";
          ctx.fill();

          ctx.strokeStyle = "#f59e0b";
          ctx.lineWidth = 2.5;
          ctx.setLineDash([8, 6]);
          ctx.stroke();
          ctx.restore();

          ctx.font = "bold 11px sans-serif";
          ctx.fillStyle = "#f59e0b";
          ctx.fillText(
            `+${bufferDistance}m Outer Boundary Offset`,
            bPts[0].x * w + 8,
            bPts[0].y * h - 8,
          );
        }

        ctx.beginPath();
        ctx.moveTo(pts[0].x * w, pts[0].y * h);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x * w, pts[i].y * h);
        }

        if (pts.length >= 3) {
          ctx.closePath();
          ctx.fillStyle =
            intrusionAlertRef.current === "critical" ? "rgba(239, 68, 68, 0.4)" : `${curColor}33`;
          ctx.fill();
        }

        ctx.strokeStyle = intrusionAlertRef.current === "critical" ? "#ef4444" : curColor;
        ctx.lineWidth = 3.5;
        ctx.setLineDash([]);
        ctx.stroke();

        pts.forEach((pt, idx) => {
          const px = pt.x * w;
          const py = pt.y * h;
          const isHovered = hoveredIdxRef.current === idx;
          const isDragged = draggedIdxRef.current === idx;

          ctx.beginPath();
          ctx.arc(px, py, isDragged || isHovered ? 10 : 7, 0, Math.PI * 2);
          ctx.fillStyle = isDragged ? "#f59e0b" : isHovered ? "#3b82f6" : "#ffffff";
          ctx.fill();
          ctx.strokeStyle = curColor;
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.font = "bold 11px sans-serif";
          ctx.fillStyle = "#ffffff";
          ctx.fillText(`P${idx + 1}`, px + 10, py - 6);
        });
      }

      animFrameIdRef.current = requestAnimationFrame(renderOverlay);
    };

    animFrameIdRef.current = requestAnimationFrame(renderOverlay);
    return () => {
      if (animFrameIdRef.current) cancelAnimationFrame(animFrameIdRef.current);
    };
  }, []);

  // Click & Drag Handlers
  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    return {
      x: rect.width > 0 ? Math.max(0, Math.min(1, clientX / rect.width)) : 0,
      y: rect.height > 0 ? Math.max(0, Math.min(1, clientY / rect.height)) : 0,
    };
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const threshold = rect.width > 0 ? 25 / rect.width : 0.04;

    const clickedIdx = points.findIndex(
      (p) => Math.hypot(p.x - coords.x, p.y - coords.y) <= threshold,
    );

    if (clickedIdx !== -1) {
      setDraggedIdx(clickedIdx);
      draggedIdxRef.current = clickedIdx;
    } else {
      setPoints((prev) => [...prev, coords]);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const coords = getCanvasCoords(e);
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (draggedIdx !== null) {
      setPoints((prev) => {
        const next = [...prev];
        next[draggedIdx] = coords;
        return next;
      });
    } else {
      const rect = canvas.getBoundingClientRect();
      const threshold = rect.width > 0 ? 25 / rect.width : 0.04;

      const hover = points.findIndex(
        (p) => Math.hypot(p.x - coords.x, p.y - coords.y) <= threshold,
      );
      setHoveredIdx(hover !== -1 ? hover : null);
      hoveredIdxRef.current = hover !== -1 ? hover : null;
    }
  };

  const handleCanvasMouseUp = () => {
    setDraggedIdx(null);
    draggedIdxRef.current = null;
  };

  const applyPreset = (preset: "box" | "center" | "trapezoid") => {
    if (preset === "box") {
      setPoints([
        { x: 0.1, y: 0.1 },
        { x: 0.9, y: 0.1 },
        { x: 0.9, y: 0.9 },
        { x: 0.1, y: 0.9 },
      ]);
    } else if (preset === "center") {
      setPoints([
        { x: 0.25, y: 0.25 },
        { x: 0.75, y: 0.25 },
        { x: 0.75, y: 0.75 },
        { x: 0.25, y: 0.75 },
      ]);
    } else if (preset === "trapezoid") {
      setPoints([
        { x: 0.3, y: 0.2 },
        { x: 0.7, y: 0.2 },
        { x: 0.9, y: 0.85 },
        { x: 0.1, y: 0.85 },
      ]);
    }
  };

  const clearPoints = () => setPoints([]);
  const removePoint = (idx: number) => setPoints((prev) => prev.filter((_, i) => i !== idx));

  const handleSave = () => {
    if (points.length < 3) {
      alert("Please define at least 3 points to form a closed land boundary.");
      return;
    }
    const normalizedIpUrl = ipWebcamUrlInput.trim().replace(/\/+$/, "");
    const selectedCam = cameras.find((c) => c.id === selectedCameraId);

    // Build cameraSource label: prefer selected camera name, else derive from source mode
    let cameraSourceLabel: string;
    if (selectedCam) {
      cameraSourceLabel = `${selectedCam.name} (${selectedCam.type.replace(/_/g, " ")})`;
    } else if (sourceMode === "image") {
      cameraSourceLabel = "Base Zone Image (zone.jpg)";
    } else if (sourceMode === "ip_webcam") {
      cameraSourceLabel = `Phone Camera (${normalizedIpUrl})`;
    } else {
      cameraSourceLabel = "Default Camera (Device 0)";
    }

    const zone: Zone = {
      id: initialZone?.id || `z_${Date.now()}`,
      name: name.trim() || (sourceMode === "image" ? "Base Crop Zone" : sourceMode === "ip_webcam" ? "Phone Camera Zone" : "Camera Boundary Zone"),
      type,
      status: intrusionAlert === "critical" ? "alert" : initialZone?.status || "normal",
      sensorIds: initialZone?.sensorIds?.length ? initialZone.sensorIds : ["CAM-01"],
      cameraId: selectedCameraId || undefined,
      cameraIp: selectedCam?.ipAddress || initialZone?.cameraIp || undefined,
      polygonPoints: points,
      bufferPolygonPoints: bufferPoints,
      bufferDistanceMeters: bufferDistance,
      enableBufferZone: enableBuffer,
      color,
      sensitivity,
      // Persist the phone camera URL so live monitoring can stream it
      ipWebcamUrl: (sourceMode === "ip_webcam" || selectedCam?.type === "phone_camera")
        ? (normalizedIpUrl || selectedCam?.ipAddress || initialZone?.ipWebcamUrl)
        : (selectedCam?.ipWebcamUrl || undefined),
      cameraSource: cameraSourceLabel,
      imageUrl: sourceMode === "image" ? imageUrl : undefined,
    };
    onSave(zone);
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-lg sm:p-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-foreground">
            {sourceMode === "image" ? (
              <ImageIcon className="h-5 w-5 text-emerald-500" />
            ) : sourceMode === "ip_webcam" ? (
              <span className="text-lg">📱</span>
            ) : (
              <Camera className="h-5 w-5 text-brand-500" />
            )}
            {sourceMode === "image"
              ? "Base Zone Boundary Setup"
              : sourceMode === "ip_webcam"
              ? "Phone Camera Zone Setup — Draw Boundary on Live Feed"
              : "Default Camera Dual-Boundary Setup"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {sourceMode === "image"
              ? "Drawing boundary on base zone image. Click and drag vertices on your crop field."
              : sourceMode === "ip_webcam"
              ? "Streaming from your phone camera (IP Webcam). Draw your land boundary directly on the live feed."
              : "Draw your land boundary. The system automatically calculates a 20-meter outer perimeter boundary offset."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* Source Mode Toggle — options for Base Zone Image, Phone Camera, and Live Camera */}
          <div className="flex items-center rounded-lg border bg-muted p-1">
            <Button
              type="button"
              size="sm"
              variant={sourceMode === "image" ? "default" : "ghost"}
              onClick={() => {
                setSourceMode("image");
                stopCamera();
              }}
              className="h-7 text-xs gap-1.5"
            >
              <ImageIcon className="h-3.5 w-3.5" /> Base Zone Image
            </Button>
            <Button
              type="button"
              size="sm"
              variant={sourceMode === "ip_webcam" ? "default" : "ghost"}
              onClick={() => {
                setSourceMode("ip_webcam");
                stopCamera();
                const phoneCam =
                  cameras.find((c) => c.type === "phone_camera") ||
                  cameras.find((c) => !!(c.ipWebcamUrl || c.ipAddress));
                if (phoneCam) {
                  setSelectedCameraId(phoneCam.id);
                  const url = phoneCam.ipWebcamUrl || phoneCam.ipAddress || "";
                  if (url) setIpWebcamUrlInput(cleanStreamBaseUrl(url));
                }
                setStreamError(false);
                setStreamLoading(true);
                setStreamKey((k) => k + 1);
              }}
              className="h-7 text-xs gap-1.5"
            >
              <span className="text-sm">📱</span> Phone Camera
            </Button>
            <Button
              type="button"
              size="sm"
              variant={sourceMode === "camera" ? "default" : "ghost"}
              onClick={() => {
                setSourceMode("camera");
                const webCam = cameras.find((c) => c.type === "default_webcam");
                if (webCam) {
                  setSelectedCameraId(webCam.id);
                }
                startCamera();
              }}
              className="h-7 text-xs gap-1.5"
            >
              <Camera className="h-3.5 w-3.5" /> Live Camera
            </Button>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <Compass className="h-3.5 w-3.5" /> Auto 20m Offset Generator Active
          </span>
        </div>
      </div>

      {/* Main Studio Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Video / Image Viewport Container */}
        <div className="flex flex-col gap-3 lg:col-span-8">
          <div className="relative aspect-video w-full overflow-hidden rounded-lg border bg-black shadow-inner">
            {sourceMode === "image" ? (
              <div className="relative h-full w-full bg-zinc-950 flex items-center justify-center">
                <img
                  src={imageUrl}
                  alt="Base Zone Test"
                  className="h-full w-full object-contain select-none pointer-events-none"
                />
              </div>
            ) : sourceMode === "ip_webcam" ? (
              /* Phone Camera IP Webcam live MJPEG stream */
              <div className="relative h-full w-full bg-zinc-950 flex items-center justify-center overflow-hidden">
                {ipWebcamUrlInput.trim() ? (
                  <>
                    <img
                      key={`stream-${streamKey}-${ipWebcamUrlInput.trim()}`}
                      src={streamError ? getSnapshotUrl(ipWebcamUrlInput) : getLiveVideoUrl(ipWebcamUrlInput)}
                      alt="Phone Camera Live Feed"
                      className="h-full w-full object-contain select-none"
                      onLoad={() => {
                        setStreamLoading(false);
                      }}
                      onError={(e) => {
                        const el = e.currentTarget as HTMLImageElement;
                        const shot = getSnapshotUrl(ipWebcamUrlInput);
                        if (!streamError && shot && !el.src.includes("shot.jpg")) {
                          setStreamError(true);
                          el.src = shot;
                        } else {
                          setStreamError(true);
                          setStreamLoading(false);
                        }
                      }}
                    />
                    {streamLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white gap-2 pointer-events-none z-10">
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
                        <span className="text-xs font-medium">Connecting to Phone Camera Live Feed...</span>
                      </div>
                    )}
                    {streamError && (
                      <div className="absolute bottom-14 left-4 right-4 z-20 flex items-center justify-between rounded-lg bg-black/90 p-2.5 text-xs text-amber-300 border border-amber-500/30 backdrop-blur">
                        <div className="flex items-center gap-2">
                          <span className="text-base">⚠️</span>
                          <span>Live stream disconnected. Displaying snapshot fallback.</span>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setStreamError(false);
                            setStreamLoading(true);
                            setStreamKey((k) => k + 1);
                          }}
                          className="h-6 text-[10px] bg-zinc-900 border-zinc-700 text-white hover:bg-zinc-800"
                        >
                          <RefreshCw className="mr-1 h-3 w-3" /> Reconnect
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-zinc-400 text-center p-6">
                    <span className="text-5xl">📱</span>
                    <p className="text-sm font-semibold text-white">Phone Camera Selected</p>
                    <p className="text-xs text-zinc-400 max-w-sm">
                      Select a camera from the dropdown on the right or enter your IP Webcam URL to start the live video feed.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className="h-full w-full object-contain"
              />
            )}

            <canvas
              ref={canvasRef}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              className="absolute inset-0 h-full w-full cursor-crosshair touch-none object-contain"
            />

            {/* Badges */}
            <div className="absolute left-3 top-3 flex flex-wrap gap-2 pointer-events-none">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-black/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                {sourceMode === "image"
                  ? "Base Zone Image (zone.jpg)"
                  : sourceMode === "ip_webcam"
                  ? (() => {
                      const selCam = cameras.find((c) => c.id === selectedCameraId);
                      return `📱 ${selCam ? selCam.name : "Phone Camera"} — ${ipWebcamUrlInput.trim() || "Live Feed"}`;
                    })()
                  : (() => {
                      const selCam = cameras.find((c) => c.id === selectedCameraId);
                      return `📷 ${selCam ? selCam.name : "Default Camera (Device 0)"}`;
                    })()}
              </span>

              {enableBuffer && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/90 px-2.5 py-1 text-xs font-bold text-white shadow-md backdrop-blur">
                  <Maximize className="h-3.5 w-3.5" /> Auto {bufferDistance}m Outer Boundary Offset
                </span>
              )}

              {intrusionAlert === "critical" && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2.5 py-1 text-xs font-bold text-white shadow-lg animate-bounce">
                  <ShieldAlert className="h-3.5 w-3.5" /> CRITICAL: PRIMARY LAND INTRUSION
                </span>
              )}
              {intrusionAlert === "warning" && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-bold text-white shadow-lg animate-bounce">
                  <ShieldAlert className="h-3.5 w-3.5" /> WARNING: 20M BUFFER ZONE DETECTED
                </span>
              )}
            </div>

            {/* Mode Switcher */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-lg bg-black/85 p-2 backdrop-blur">
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant={viewMode === "feed" ? "default" : "ghost"}
                  onClick={() => setViewMode("feed")}
                  className="h-7 text-xs"
                >
                  <Eye className="mr-1 h-3.5 w-3.5" /> Dual Boundaries
                </Button>
                <Button
                  size="sm"
                  variant={viewMode === "mask" ? "default" : "ghost"}
                  onClick={() => setViewMode("mask")}
                  className="h-7 text-xs"
                >
                  <Layers className="mr-1 h-3.5 w-3.5" /> Binary Mask Mode
                </Button>
              {sourceMode === "camera" && (
                <Button
                  size="sm"
                  variant={viewMode === "motion" ? "default" : "ghost"}
                  onClick={() => setViewMode("motion")}
                  className="h-7 text-xs"
                >
                  <Activity className="mr-1 h-3.5 w-3.5" /> Motion Monitor
                </Button>
              )}
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={clearPoints}
                className="h-7 border-zinc-700 bg-zinc-900 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                <RotateCcw className="mr-1 h-3 w-3" /> Clear Land Points
              </Button>
            </div>

            {sourceMode === "camera" && cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-zinc-950/90 p-6 text-center text-white z-20">
                <VideoOff className="h-10 w-10 text-red-500" />
                <p className="max-w-md text-sm font-medium">{cameraError}</p>
                <Button onClick={startCamera} size="sm" className="bg-brand-600 hover:bg-brand-500">
                  Retry Camera Stream
                </Button>
              </div>
            )}
          </div>

          {/* Presets Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 p-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">Presets:</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => applyPreset("center")}
                className="h-7 text-xs"
              >
                Center Field
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => applyPreset("trapezoid")}
                className="h-7 text-xs"
              >
                Trapezoid Land
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => applyPreset("box")}
                className="h-7 text-xs"
              >
                Full Field
              </Button>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              {points.length} Land Vertices {points.length < 3 ? "(Min 3 required)" : ""}
            </span>
          </div>
        </div>

        {/* Right Form Controls */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-4">
          <div className="flex flex-col gap-4">
            {/* ─── Camera Selection Dropdown ─────────────────────────── */}
            {cameras.length > 0 && (
              <div className="rounded-lg border border-brand-500/30 bg-brand-500/5 p-3.5 flex flex-col gap-2.5">
                <Label className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Camera className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                  Select Camera
                </Label>
                <Select
                  value={selectedCameraId}
                  onValueChange={handleCameraSelect}
                >
                  <SelectTrigger id="cam-select" className="w-full bg-background">
                    <SelectValue placeholder="-- Choose a registered camera --" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">-- No camera selected --</SelectItem>
                    {cameras.map((cam) => {
                      const camIp = cam.ipWebcamUrl || cam.ipAddress || "";
                      return (
                        <SelectItem key={cam.id} value={cam.id}>
                          <div className="flex items-center justify-between gap-2 w-full text-left">
                            <span className="flex items-center gap-1.5 font-medium truncate">
                              <span>
                                {cam.type === "phone_camera" ? "📱" :
                                 cam.type === "default_webcam" ? "💻" :
                                 cam.type === "ip_camera" ? "🌐" :
                                 cam.type === "rtsp_stream" ? "📡" : "🔌"}
                              </span>
                              <span>{cam.name}</span>
                            </span>
                            {camIp && (
                              <span className="text-[11px] font-mono text-muted-foreground shrink-0">
                                {camIp.replace(/^https?:\/\//i, "")}
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>

                {/* Selected Camera Details Card with Full IP Address Display */}
                {selectedCameraId && (() => {
                  const cam = cameras.find((c) => c.id === selectedCameraId);
                  if (!cam) return null;
                  const fullIp =
                    cam.ipWebcamUrl ||
                    cam.ipAddress ||
                    (cam.type === "default_webcam"
                      ? "Integrated Video Device (USB/Internal)"
                      : "Not configured");

                  return (
                    <div className="flex flex-col gap-2.5 rounded-lg border border-brand-500/20 bg-background/95 p-3 text-xs shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-foreground flex items-center gap-1.5 truncate">
                          <span>
                            {cam.type === "phone_camera" ? "📱" : cam.type === "default_webcam" ? "💻" : "🌐"}
                          </span>
                          <span className="truncate">{cam.name}</span>
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase shrink-0",
                            cam.status === "online"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-500/20"
                              : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                          )}
                        >
                          {cam.status}
                        </span>
                      </div>

                      {/* Dedicated IP Address Row — Full text shown clearly, never cut off */}
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11px] text-muted-foreground font-medium">
                          <span>Camera IP / Stream Address:</span>
                          {cam.type === "phone_camera" && (
                            <span className="text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold">
                              ● Live Feed Ready
                            </span>
                          )}
                        </div>
                        <div className="rounded bg-muted/70 p-2 border font-mono text-xs">
                          <code className="text-foreground font-semibold break-all select-all">
                            {fullIp}
                          </code>
                        </div>
                      </div>

                      {/* Camera ID and Hardware Type */}
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground border-t pt-1.5">
                        <span>
                          Camera ID: <code className="font-mono text-foreground font-semibold">{cam.id}</code>
                        </span>
                        <span className="capitalize">{cam.type.replace(/_/g, " ")}</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Direct Phone Camera Stream URL input when Phone Camera mode is active */}
            {sourceMode === "ip_webcam" && (
              <div className="rounded-lg border border-brand-500/20 bg-brand-500/5 p-3 flex flex-col gap-2">
                <Label htmlFor="ipwc-stream-input" className="flex items-center gap-1.5 text-xs font-semibold">
                  <span>📱</span> Phone Camera Live Stream URL
                </Label>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="ipwc-stream-input"
                    value={ipWebcamUrlInput}
                    onChange={(e) => {
                      setIpWebcamUrlInput(e.target.value);
                      setStreamError(false);
                    }}
                    placeholder="http://192.168.1.6:8080"
                    className="font-mono text-xs h-8 bg-background"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setStreamError(false);
                      setStreamLoading(true);
                      setStreamKey((k) => k + 1);
                    }}
                    className="h-8 text-xs shrink-0 bg-background hover:bg-muted"
                  >
                    <RefreshCw className="mr-1 h-3 w-3" /> Connect
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Stream from IP Webcam app (e.g. <code className="font-mono text-foreground">http://192.168.1.6:8080</code>).
                </p>
              </div>
            )}

            <div>
              <Label htmlFor="zname">Zone Name</Label>
              <Input
                id="zname"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. North Paddy Field & Perimeter"
                className="mt-1"
              />
            </div>

            <div>
              <Label>Zone Type</Label>
              <Select value={type} onValueChange={(v) => setType(v as Zone["type"])}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="boundary">Boundary / Perimeter</SelectItem>
                  <SelectItem value="crop">Crop Protection Area</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 20-Meter Auto Boundary Offset Generator Control */}
            <div className="rounded-lg border bg-brand-500/10 border-brand-500/20 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Compass className="h-4 w-4 text-brand-600 dark:text-brand-400" /> Auto 20m Outer
                  Boundary
                </span>
                <Switch checked={enableBuffer} onCheckedChange={setEnableBuffer} />
              </div>

              {enableBuffer && (
                <div className="mt-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span>Outer Perimeter Distance:</span>
                    <span className="font-bold text-foreground">{bufferDistance} Meters</span>
                  </div>
                  <Slider
                    value={[bufferDistance]}
                    onValueChange={([val]) => setBufferDistance(val)}
                    min={5}
                    max={50}
                    step={5}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Automatically expands an outer warning boundary {bufferDistance}m away on all
                    sides around your land polygon.
                  </p>
                </div>
              )}
            </div>

            <div>
              <Label htmlFor="zcolor">Land Boundary Color</Label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  id="zcolor"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border p-1"
                />
                <span className="text-xs font-mono text-muted-foreground">{color}</span>
              </div>
            </div>

            <div className="rounded-lg border bg-muted/30 p-3">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1">
                  <Sliders className="h-3.5 w-3.5 text-brand-500" /> Detection Sensitivity
                </span>
                <span>{sensitivity}%</span>
              </div>
              <Slider
                value={[sensitivity]}
                onValueChange={([val]) => setSensitivity(val)}
                min={10}
                max={90}
                step={5}
                className="mt-3"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">Land Boundary Vertices</Label>
              <div className="max-h-32 overflow-y-auto rounded-md border bg-background p-2">
                {points.map((pt, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between py-1 text-xs text-muted-foreground border-b last:border-0"
                  >
                    <span>
                      P{idx + 1}: X: {Math.round(pt.x * 100)}%, Y: {Math.round(pt.y * 100)}%
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removePoint(idx)}
                      className="h-5 w-5 text-status-critical"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex gap-2 border-t pt-4">
            <Button variant="outline" onClick={onCancel} className="flex-1">
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              className="flex-1 bg-brand-700 hover:bg-brand-500"
              disabled={points.length < 3}
            >
              <Check className="mr-1 h-4 w-4" /> Save Zone
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
