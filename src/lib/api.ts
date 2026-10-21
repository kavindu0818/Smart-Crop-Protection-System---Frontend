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
  zoneId?: string;
  zoneName?: string;
  confidence: number;
  imagePath?: string | null;
  detectedTime?: string | null;
  status?: string | null;
  detectedArea?: string | null;
}

import type { AnimalClass, Severity, Detection, Zone } from "./types";
export type { Detection, Zone };

// ─── Zone Cache & Resolution ──────────────────────────────────────────────────
const ZONES_STORAGE_KEY = "cropguard_cached_zones_v1";
let inMemoryZones: Zone[] = [];

export function getCachedZones(): Zone[] {
  if (inMemoryZones.length > 0) return inMemoryZones;
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(ZONES_STORAGE_KEY);
      if (raw) {
        inMemoryZones = JSON.parse(raw);
        return inMemoryZones;
      }
    } catch (_) {}
  }
  return [];
}

export function setCachedZones(zones: Zone[]): void {
  if (Array.isArray(zones)) {
    inMemoryZones = zones;
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(ZONES_STORAGE_KEY, JSON.stringify(zones));
      } catch (_) {}
    }
  }
}

/**
 * Resolves any zone reference (such as raw zoneId "z_1789514944184") to the human-readable
 * Zone Name (e.g. "Base Crop Zone"). Alerts must show zoneName, never a raw zoneId.
 */
export function resolveZoneName(zoneInput?: string | null): string {
  if (!zoneInput) return "";
  const trimmed = zoneInput.trim();
  if (!trimmed) return "";

  const zones = getCachedZones();

  // 1. Direct match by zone ID
  const byId = zones.find((z) => z.id === trimmed || z.id.toLowerCase() === trimmed.toLowerCase());
  if (byId && byId.name) return byId.name;

  // 2. Direct match by zone Name
  const byName = zones.find((z) => z.name.toLowerCase() === trimmed.toLowerCase());
  if (byName && byName.name) return byName.name;

  // 3. Match normalized slug
  const bySlug = zones.find(
    (z) => z.name.toLowerCase().replace(/\s+/g, "-") === trimmed.toLowerCase(),
  );
  if (bySlug && bySlug.name) return bySlug.name;

  // 4. If input is a generated ID format (e.g. "z_1789514944184") and we have registered zones,
  // map it to the active registered zone's real human-readable name
  if (/^(z_|zone[_-]?)\w+/i.test(trimmed) && zones.length > 0 && zones[0]?.name) {
    return zones[0].name;
  }
  if (zones.length === 1 && zones[0]?.name) {
    return zones[0].name;
  }

  return trimmed;
}

export function resolveZoneId(zoneInput?: string | null): string {
  if (!zoneInput) return "";
  const trimmed = zoneInput.trim();
  if (!trimmed) return "";

  const zones = getCachedZones();
  const byId = zones.find((z) => z.id === trimmed || z.id.toLowerCase() === trimmed.toLowerCase());
  if (byId) return byId.id;

  const byName = zones.find((z) => z.name.toLowerCase() === trimmed.toLowerCase());
  if (byName) return byName.id;

  return trimmed;
}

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
  const rawConf = typeof dto.confidence === "number" ? dto.confidence : parseFloat(String(dto.confidence));
  const validConf = !isNaN(rawConf) ? rawConf : 0.85;
  const normalizedConfidence =
    validConf > 1.0 ? Math.min(1.0, validConf / 100) : validConf;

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

  // Always resolve to the human-readable zoneName, never use raw zoneId for alert
  const rawZone = (dto.zone || "").trim();
  const explicitZoneName = (dto.zoneName || "").trim();
  const explicitZoneId = (dto.zoneId || "").trim();

  const resolvedName = explicitZoneName && !/^(z_\d+|zone_\d+)/i.test(explicitZoneName)
    ? explicitZoneName
    : resolveZoneName(explicitZoneName || rawZone);

  const zoneName = resolvedName || resolveZoneName(rawZone) || rawZone;
  const zoneId = explicitZoneId || resolveZoneId(rawZone) || (rawZone ? rawZone.toLowerCase().replace(/\s+/g, "-") : "");

  return {
    id: dto.id ? String(dto.id) : `det-${Date.now()}`,
    zoneId,
    zoneName,
    animalClass,
    animalName: dto.animalName || "Unknown Animal",
    confidence: Math.round(normalizedConfidence * 100) / 100,
    imageUrl,
    deterrentActivated: severityFor(animalClass) !== "info",
    timestamp: dto.detectedTime || new Date().toISOString(),
    status: dto.status || "DETECTED",
    detectedArea: dto.detectedArea || (dto as any).detected_area || undefined,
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
        const rawConf =
          typeof dto.confidence === "number" ? dto.confidence : parseFloat(String(dto.confidence));
        const hasZone = Boolean(dto.zone && dto.zone.trim());
        const isDummyZone = (dto.zone || "").trim().toLowerCase() === "zone a";
        return (
          name &&
          !name.includes("no_animal") &&
          !name.includes("uncertain") &&
          name !== "none" &&
          !isNaN(rawConf) &&
          rawConf > 0 &&
          hasZone &&
          !isDummyZone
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
      return;
    }

    if (rawData.startsWith("MESSAGE")) {
      try {
        // Reject messages from alarm or other channels if any
        if (rawData.includes("destination:/topic/alarms") || rawData.includes("subscription:sub-1")) {
          return;
        }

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

        // Validate that this is a real detection with a valid numeric confidence
        const rawConf =
          typeof data.confidence === "number" ? data.confidence : parseFloat(String(data.confidence));
        if (isNaN(rawConf) || rawConf <= 0) {
          return;
        }

        // Must have a real zone received from backend; reject messages without a zone
        if (!data.zone || !data.zone.trim()) {
          return;
        }

        // Reject any dummy / fallback "Zone A"
        if (data.zone.trim().toLowerCase() === "zone a") {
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
      setCachedZones(data);
      return data;
    }
    return null;
  } catch (err) {
    console.warn("Backend /api/zones unavailable; using local stored zones:", err);
    return getCachedZones();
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
    const current = getCachedZones();
    setCachedZones([saved, ...current.filter((z) => z.id !== saved.id)]);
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

const CAMERAS_STORAGE_KEY = "cropguard_cached_cameras_v1";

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
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(CAMERAS_STORAGE_KEY, JSON.stringify(data));
        } catch (_) {}
      }
      return data;
    }
    return null;
  } catch (err) {
    console.warn("Backend /api/cameras unavailable; checking local cache:", err);
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(CAMERAS_STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch (_) {}
    }
    return null;
  }
}

export async function saveCameraToBackend(camera: CameraDevice): Promise<CameraDevice | null> {
  // Update local cache optimistically
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(CAMERAS_STORAGE_KEY);
      const list: CameraDevice[] = raw ? JSON.parse(raw) : [];
      const idx = list.findIndex((c) => c.id === camera.id);
      if (idx >= 0) list[idx] = camera;
      else list.unshift(camera);
      localStorage.setItem(CAMERAS_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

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

/**
 * updateCameraZoneLink — Bidirectional Camera ↔ Zone relationship update.
 *
 * After a Zone is saved, call this to stamp the camera's `zone_id` field in
 * the backend database. Tries PATCH first (partial update); falls back to a
 * full PUT with the merged camera object if the backend doesn't support PATCH.
 *
 * @param cameraId  The camera's string ID
 * @param zoneId    The zone ID to associate (pass null/undefined to unlink)
 */
export async function updateCameraZoneLink(
  cameraId: string,
  zoneId: string | null | undefined,
): Promise<boolean> {
  if (!cameraId) return false;
  try {
    // Attempt PATCH first — lightweight partial update
    const patchRes = await fetch(`/api/cameras/${encodeURIComponent(cameraId)}`, {
      method: "PATCH",
      headers: getJsonHeaders(),
      body: JSON.stringify({ zoneId: zoneId ?? null }),
    });
    if (patchRes.ok) {
      console.info(`[Camera] zone_id linked: camera=${cameraId} → zone=${zoneId}`);
      return true;
    }
    if (patchRes.status === 405 || patchRes.status === 404) {
      // Backend may not support PATCH — fall back to fetching full camera then PUT
      const getRes = await fetch(`/api/cameras/${encodeURIComponent(cameraId)}`, {
        headers: getAuthHeaders(),
      });
      if (!getRes.ok) {
        handleAuthError(getRes.status);
        return false;
      }
      const existing: CameraDevice = await getRes.json();
      const merged: CameraDevice = { ...existing, zoneId: zoneId ?? undefined };
      const putRes = await fetch(`/api/cameras/${encodeURIComponent(cameraId)}`, {
        method: "PUT",
        headers: getJsonHeaders(),
        body: JSON.stringify(merged),
      });
      if (putRes.ok) {
        console.info(`[Camera] zone_id linked via PUT fallback: camera=${cameraId} → zone=${zoneId}`);
        return true;
      }
      // Last resort: POST (upsert) with full merged object
      const postRes = await fetch(`/api/cameras`, {
        method: "POST",
        headers: getJsonHeaders(),
        body: JSON.stringify(merged),
      });
      if (postRes.ok) {
        console.info(`[Camera] zone_id linked via POST upsert: camera=${cameraId} → zone=${zoneId}`);
        return true;
      }
      console.warn(`[Camera] All attempts to update zone_id failed for camera ${cameraId}`);
      return false;
    }
    handleAuthError(patchRes.status);
    return false;
  } catch (err) {
    console.warn(`Failed to update camera zone link for ${cameraId}:`, err);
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

