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

import type { AnimalClass, Severity, Detection } from "./types";
export type { Detection };

// ─── Animal image fallbacks ────────────────────────────────────────────────────

const DEFAULT_ANIMAL_IMAGES: Record<string, string> = {
  elephant: "/images/elephant.jpg",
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

import { severityFor } from "./constants";

export function mapBackendDetectionToFrontend(dto: BackendDetectionDTO): Detection {
  const animalClass = normalizeAnimalClass(dto.animalName || "");
  const normalizedConfidence =
    dto.confidence > 1.0 ? Math.min(1.0, dto.confidence / 100) : dto.confidence;

  let imageUrl =
    dto.imagePath &&
    dto.imagePath.trim().length > 0 &&
    !dto.imagePath.startsWith("/images/detections/")
      ? dto.imagePath.startsWith("http")
        ? dto.imagePath
        : `/api/images${dto.imagePath}` // relative path through proxy
      : DEFAULT_ANIMAL_IMAGES[animalClass] || DEFAULT_ANIMAL_IMAGES.wild_boar;

  // Replace any previous lion photo reference (photo-1546182990-dffeafbe841d) with proper elephant image
  if (
    imageUrl.includes("1546182990-dffeafbe841d") ||
    (animalClass === "elephant" && (!dto.imagePath || dto.imagePath.includes("1546182990-dffeafbe841d") || imageUrl.includes("unsplash.com")))
  ) {
    imageUrl = "/images/elephant.jpg";
  }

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

function getAuthHeaders(): HeadersInit {
  const headers: HeadersInit = {};
  const token = localStorage.getItem("auth_token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

function getJsonHeaders(): HeadersInit {
  return {
    ...getAuthHeaders(),
    "Content-Type": "application/json",
  };
}

import { store, logout } from "@/store";

function handleAuthError(status: number) {
  if (status === 401 || status === 403) {
    localStorage.removeItem("auth_token");
    store.dispatch(logout());
    if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
      window.location.href = "/login";
    }
  }
}

export async function fetchAllDetections(): Promise<Detection[]> {
  try {
    const res = await fetch("/api/detections", {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      handleAuthError(res.status);
      throw new Error(`HTTP ${res.status}`);
    }
    const data: BackendDetectionDTO[] = await res.json();
    return data
      .filter((dto) => {
        const name = (dto.animalName || "").toLowerCase().trim();
        return (
          name &&
          !name.includes("no_animal") &&
          !name.includes("uncertain") &&
          name !== "none"
        );
      })
      .map(mapBackendDetectionToFrontend)
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  } catch (err) {
    console.error("Failed to fetch detections from backend:", err);
    return [];
  }
}

export async function fetchLatestDetection(): Promise<Detection | null> {
  try {
    const res = await fetch("/api/detections/latest", {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      handleAuthError(res.status);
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

// ─── WebSocket / STOMP Shared Connection Manager ─────────────────────────
//
// Spring Boot registers STOMP WebSocket endpoints at /ws and /ws/websocket.
// Vite proxies /ws -> http://localhost:8080 with ws: true.
// A single shared connection is maintained so multiple components
// (layout alert banner, dashboard, live monitoring, history, reports)
// share one robust connection without reconnection thrashing or duplicate sockets.

type DetectionListener = (detection: Detection) => void;
const listeners = new Set<DetectionListener>();

let sharedWs: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;
let isExplicitlyClosed = false;

function getWsUrl(): string {
  if (typeof window === "undefined") return "ws://localhost:8080/ws/websocket";
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws/websocket`;
}

function ensureWebSocketConnected() {
  if (typeof window === "undefined") return;
  if (
    sharedWs &&
    (sharedWs.readyState === WebSocket.OPEN || sharedWs.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }

  isExplicitlyClosed = false;
  const wsUrl = getWsUrl();

  try {
    sharedWs = new WebSocket(wsUrl);
  } catch (err) {
    console.warn("[WS] Instantiation failed:", err);
    scheduleReconnect();
    return;
  }

  sharedWs.onopen = () => {
    console.info("[WS] Connected to Spring Boot STOMP endpoint:", wsUrl);
    reconnectAttempts = 0;
    // Send STOMP CONNECT frame
    sharedWs?.send("CONNECT\naccept-version:1.1,1.0\nheart-beat:10000,10000\n\n\0");
  };

  sharedWs.onmessage = (event: MessageEvent) => {
    const rawData: string = typeof event.data === "string" ? event.data : "";
    if (!rawData || rawData === "\n" || rawData === "\r\n") {
      // Keepalive heartbeat ping from broker
      return;
    }

    if (rawData.startsWith("CONNECTED")) {
      console.info("[WS] STOMP session established; subscribing to /topic/animal-detection");
      sharedWs?.send("SUBSCRIBE\nid:sub-0\ndestination:/topic/animal-detection\n\n\0");
      sharedWs?.send("SUBSCRIBE\nid:sub-1\ndestination:/topic/alarms\n\n\0");
      return;
    }

    if (rawData.startsWith("MESSAGE")) {
      try {
        let bodyStr = "";
        const crlfIndex = rawData.indexOf("\r\n\r\n");
        const lfIndex = rawData.indexOf("\n\n");

        if (crlfIndex !== -1 && (lfIndex === -1 || crlfIndex <= lfIndex)) {
          bodyStr = rawData.substring(crlfIndex + 4);
        } else if (lfIndex !== -1) {
          bodyStr = rawData.substring(lfIndex + 2);
        }

        bodyStr = bodyStr.replace(/\0+$/, "").trim();
        if (!bodyStr) return;

        const data: BackendDetectionDTO = JSON.parse(bodyStr);
        const animalName = (data.animalName || "").toLowerCase().trim();
        if (
          !animalName ||
          animalName.includes("no_animal") ||
          animalName === "uncertain" ||
          animalName === "none"
        ) {
          return;
        }

        const detection = mapBackendDetectionToFrontend(data);
        listeners.forEach((listener) => {
          try {
            listener(detection);
          } catch (err) {
            console.error("[WS] Error in detection listener:", err);
          }
        });
      } catch (err) {
        console.error("[WS] Error parsing STOMP message:", err);
      }
    }
  };

  sharedWs.onerror = () => {
    // Suppress noise, handled by onclose
  };

  sharedWs.onclose = (e) => {
    sharedWs = null;
    if (!isExplicitlyClosed && listeners.size > 0) {
      console.info(`[WS] Connection closed (code=${e.code}). Reconnecting...`);
      scheduleReconnect();
    }
  };
}

function scheduleReconnect() {
  if (reconnectTimer) clearTimeout(reconnectTimer);
  reconnectAttempts++;
  const delay = Math.min(1000 * Math.pow(1.5, Math.min(reconnectAttempts, 5)), 10000);
  reconnectTimer = setTimeout(() => {
    ensureWebSocketConnected();
  }, delay);
}

// Auto-reconnect when browser comes back online
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    console.info("[WS] Network online, reconnecting WebSocket immediately");
    reconnectAttempts = 0;
    ensureWebSocketConnected();
  });
}

export function subscribeToWebSocketDetections(
  onDetectionReceived: (detection: Detection) => void,
): () => void {
  // Guard: don't run on SSR
  if (typeof window === "undefined") return () => {};

  listeners.add(onDetectionReceived);
  ensureWebSocketConnected();

  return () => {
    listeners.delete(onDetectionReceived);
  };
}

// ─── Zone Management Backend API ─────────────────────────────────────────────

import type { Zone } from "./types";

export async function fetchZonesFromBackend(): Promise<Zone[] | null> {
  try {
    const res = await fetch("/api/zones", {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      handleAuthError(res.status);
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
      headers: getJsonHeaders(),
      body: JSON.stringify(zone),
    });
    if (!res.ok) {
      handleAuthError(res.status);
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

import type { CameraDevice, User } from "./types";

export async function fetchUsersFromBackend(): Promise<User[] | null> {
  try {
    const res = await fetch("/api/users", {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      handleAuthError(res.status);
      if (res.status === 404) return null;
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (Array.isArray(data)) {
      return data;
    }
    return null;
  } catch (err) {
    console.warn("Backend /api/users unavailable; using empty list:", err);
    return null;
  }
}

export async function fetchCurrentFarmerProfile(email?: string): Promise<User | null> {
  try {
    const res = await fetch("/api/auth/me", {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (_e) {
    // Ignore error
  }

  // Fallback: search /api/users if email is known
  if (email) {
    try {
      const allUsers = await fetchUsersFromBackend();
      if (allUsers) {
        const found = allUsers.find(
          (u) => u.email.toLowerCase() === email.toLowerCase(),
        );
        if (found) return found;
      }
    } catch (_e) {
      // Ignore error
    }
  }

  return null;
}

export async function updateUserProfileInBackend(user: Partial<User>): Promise<boolean> {
  try {
    const endpoint = user.id ? `/api/users/${encodeURIComponent(user.id)}` : "/api/auth/profile";
    const res = await fetch(endpoint, {
      method: "PUT",
      headers: getJsonHeaders(),
      body: JSON.stringify(user),
    });
    return res.ok;
  } catch (err) {
    console.warn("Failed to update user profile in backend:", err);
    return false;
  }
}

export async function fetchCamerasFromBackend(): Promise<CameraDevice[] | null> {
  try {
    const res = await fetch("/api/cameras", {
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      handleAuthError(res.status);
      if (res.status === 404) return null;
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (Array.isArray(data)) {
      return data;
    }
    return null;
  } catch (err) {
    console.warn("Backend /api/cameras unavailable; using empty list:", err);
    return null;
  }
}

export async function saveCameraToBackend(camera: CameraDevice): Promise<CameraDevice | null> {
  try {
    const res = await fetch("/api/cameras", {
      method: "POST",
      headers: getJsonHeaders(),
      body: JSON.stringify(camera),
    });
    if (!res.ok) {
      handleAuthError(res.status);
      console.warn(`Backend POST /api/cameras failed with status ${res.status}`);
      return null;
    }
    return await res.json();
  } catch (err) {
    console.warn("Failed to reach backend /api/cameras:", err);
    return null;
  }
}

export async function deleteCameraFromBackend(cameraId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/cameras/${encodeURIComponent(cameraId)}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    if (!res.ok) handleAuthError(res.status);
    return res.ok;
  } catch (err) {
    console.warn(`Failed to delete camera ${cameraId} on backend:`, err);
    return false;
  }
}

export async function deleteZoneFromBackend(zoneId: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/zones/${encodeURIComponent(zoneId)}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    if (!res.ok) handleAuthError(res.status);
    return res.ok;
  } catch (err) {
    console.warn(`Failed to delete zone ${zoneId} on backend:`, err);
    return false;
  }
}

