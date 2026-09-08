/**
 * api.ts — Backend integration for Smart Crop Protection System
 *
 * REST calls use relative paths (/api/...) so Vite's dev proxy forwards them
 * to http://localhost:8080 without CORS issues.
 *
 * WebSocket uses the raw STOMP-over-WebSocket path that Spring Boot exposes
 * when SockJS is enabled: /ws/websocket — also proxied by Vite.
 */

export interface BackendDetectionDTO {
  id?: number;
  animalName: string;
  zone: string;
  confidence: number;
  imagePath?: string | null;
  detectedTime?: string | null;
  status?: string | null;
}

export type AnimalClass = "elephant" | "deer" | "cow" | "wild_boar" | "monkey" | "bird" | "human";
export type Severity = "critical" | "warning" | "info";

export interface Detection {
  id: string;
  zoneId: string;
  zoneName: string;
  animalClass: AnimalClass;
  animalName: string;
  confidence: number;
  imageUrl: string;
  deterrentActivated: boolean;
  timestamp: string;
  status: string;
}

// ─── Animal image fallbacks ────────────────────────────────────────────────────

const DEFAULT_ANIMAL_IMAGES: Record<string, string> = {
  elephant: "https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=800",
  deer: "https://images.unsplash.com/photo-1484406566174-9da000fda645?w=800",
  cow: "https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=800",
  wild_boar: "https://images.unsplash.com/photo-1591824242438-3f0f1657c1aa?w=800",
  monkey: "https://images.unsplash.com/photo-1540573133985-87b6da6d54a9?w=800",
  bird: "https://images.unsplash.com/photo-1444464666168-49d633b86797?w=800",
  human: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=800",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function normalizeAnimalClass(name: string): AnimalClass {
  if (!name) return "wild_boar";
  const lower = name
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
  if (lower.includes("elephant")) return "elephant";
  if (lower.includes("deer")) return "deer";
  if (lower.includes("cow") || lower.includes("cattle")) return "cow";
  if (lower.includes("boar") || lower.includes("pig")) return "wild_boar";
  if (lower.includes("monkey") || lower.includes("ape")) return "monkey";
  if (lower.includes("bird") || lower.includes("peacock")) return "bird";
  if (lower.includes("human") || lower.includes("person")) return "human";
  return "wild_boar";
}

export function severityFor(animal: AnimalClass | string): Severity {
  const animalClass = typeof animal === "string" ? normalizeAnimalClass(animal) : animal;
  if (animalClass === "elephant" || animalClass === "wild_boar") return "critical";
  if (animalClass === "bird" || animalClass === "monkey") return "warning";
  return "info";
}

export function mapBackendDetectionToFrontend(dto: BackendDetectionDTO): Detection {
  const animalClass = normalizeAnimalClass(dto.animalName || "");
  const normalizedConfidence =
    dto.confidence > 1.0 ? Math.min(1.0, dto.confidence / 100) : dto.confidence;

  const imageUrl =
    dto.imagePath &&
    dto.imagePath.trim().length > 0 &&
    !dto.imagePath.startsWith("/images/detections/")
      ? dto.imagePath.startsWith("http")
        ? dto.imagePath
        : `/api/images${dto.imagePath}` // relative path through proxy
      : DEFAULT_ANIMAL_IMAGES[animalClass] || DEFAULT_ANIMAL_IMAGES.wild_boar;

  const zoneStr = dto.zone || "Zone A";
  const matchedZoneId = zoneStr.toLowerCase().replace(/\s+/g, "-");

  return {
    id: dto.id ? String(dto.id) : `det-${Date.now()}`,
    zoneId: matchedZoneId,
    zoneName: zoneStr,
    animalClass,
    animalName: dto.animalName || "Unknown Animal",
    confidence: Math.round(normalizedConfidence * 100) / 100,
    imageUrl,
    deterrentActivated: severityFor(animalClass) !== "info",
    timestamp: dto.detectedTime || new Date().toISOString(),
    status: dto.status || "DETECTED",
  };
}

// ─── REST API calls (relative URLs → Vite proxy → Spring Boot :8080) ──────────

export async function fetchAllDetections(): Promise<Detection[]> {
  try {
    const res = await fetch("/api/detections");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: BackendDetectionDTO[] = await res.json();
    return data
      .map(mapBackendDetectionToFrontend)
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  } catch (err) {
    console.error("Failed to fetch detections from backend:", err);
    return [];
  }
}

export async function fetchLatestDetection(): Promise<Detection | null> {
  try {
    const res = await fetch("/api/detections/latest");
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`HTTP ${res.status}`);
    }
    const data: BackendDetectionDTO = await res.json();
    return mapBackendDetectionToFrontend(data);
  } catch (err) {
    console.error("Failed to fetch latest detection from backend:", err);
    return null;
  }
}

// ─── WebSocket / STOMP (via Vite proxy) ───────────────────────────────────────
//
// Spring Boot registers the SockJS endpoint at /ws. When SockJS is used, the
// raw WebSocket transport connects to /ws/websocket (the SockJS info path).
// Since Vite proxies /ws → http://localhost:8080 with ws:true, we use a
// relative wss:// path built from the current window location.

export function subscribeToWebSocketDetections(
  onDetectionReceived: (detection: Detection) => void,
): () => void {
  // Guard: don't run on SSR
  if (typeof window === "undefined") return () => {};

  let ws: WebSocket | null = null;
  let isClosed = false;
  let reconnectTimeout: ReturnType<typeof setTimeout>;
  let reconnectDelay = 2000;

  const connect = () => {
    // Build WebSocket URL from the current page origin so Vite proxy handles it
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/websocket`;

    try {
      ws = new WebSocket(wsUrl);
    } catch (err) {
      console.warn("WebSocket instantiation failed:", err);
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      console.info("[WS] Connected to Spring Boot STOMP endpoint");
      reconnectDelay = 2000; // reset backoff on success
      // Send STOMP CONNECT frame
      ws?.send("CONNECT\naccept-version:1.1,1.0\nheart-beat:0,0\n\n\0");
    };

    ws.onmessage = (event: MessageEvent) => {
      const msg: string = event.data;
      if (msg.startsWith("CONNECTED")) {
        // Subscribe to the animal detection topic
        ws?.send("SUBSCRIBE\nid:sub-0\ndestination:/topic/animal-detection\n\n\0");
      } else if (msg.startsWith("MESSAGE")) {
        try {
          const bodyIndex = msg.indexOf("\n\n");
          if (bodyIndex !== -1) {
            const bodyStr = msg
              .substring(bodyIndex + 2)
              .replace(/\0+$/, "")
              .trim();
            if (bodyStr) {
              const dto: BackendDetectionDTO = JSON.parse(bodyStr);
              const detection = mapBackendDetectionToFrontend(dto);
              onDetectionReceived(detection);
            }
          }
        } catch (err) {
          console.error("[WS] Error parsing message:", err);
        }
      }
    };

    ws.onerror = () => {
      // Errors are logged by onclose; suppress here to avoid noise
    };

    ws.onclose = () => {
      if (!isClosed) {
        scheduleReconnect();
      }
    };
  };

  const scheduleReconnect = () => {
    reconnectTimeout = setTimeout(() => {
      reconnectDelay = Math.min(reconnectDelay * 1.5, 30_000); // exponential backoff
      connect();
    }, reconnectDelay);
  };

  connect();

  return () => {
    isClosed = true;
    clearTimeout(reconnectTimeout);
    ws?.close();
  };
}

// ─── Zone Management Backend API ─────────────────────────────────────────────

import type { Zone } from "./mock-data";

export async function fetchZonesFromBackend(): Promise<Zone[] | null> {
  try {
    const res = await fetch("/api/zones");
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (Array.isArray(data)) {
      return data;
    }
    return null;
  } catch (err) {
    console.warn("Backend /api/zones unavailable; using local stored zones:", err);
    return null;
  }
}

export async function saveZoneToBackend(zone: Zone): Promise<Zone | null> {
  try {
    const res = await fetch("/api/zones", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(zone),
    });
    if (!res.ok) {
      console.warn(`Backend POST /api/zones failed with status ${res.status}`);
      return null;
    }
    const saved: Zone = await res.json();
    console.info("Zone successfully saved to backend database:", saved);
    return saved;
  } catch (err) {
    console.warn("Failed to reach backend /api/zones; stored locally:", err);
    return null;
  }
}

export async function deleteZoneFromBackend(zoneId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/zones/${encodeURIComponent(zoneId)}`, {
      method: "DELETE",
    });
    return res.ok;
  } catch (err) {
    console.warn(`Failed to delete zone ${zoneId} on backend:`, err);
    return false;
  }
}

