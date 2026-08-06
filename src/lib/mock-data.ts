export type AnimalClass = "elephant" | "deer" | "cow" | "wild_boar" | "monkey" | "bird" | "human";

export type Severity = "critical" | "warning" | "info";

export interface Point {
  x: number; // Normalized coordinate (0 to 1) or canvas pixel
  y: number; // Normalized coordinate (0 to 1) or canvas pixel
}

export interface CameraDevice {
  id: string;
  name: string;
  type: "default_webcam" | "ip_camera" | "rtsp_stream" | "usb_camera";
  status: "online" | "offline" | "maintenance";
  zoneId?: string; // Linked zone ID
  resolution: string; // e.g. "1080p (1920x1080)"
  ipAddress?: string; // e.g. "192.168.1.101" or "rtsp://..."
  fps?: number; // e.g. 30
  fov?: string; // e.g. "110° Wide Angle"
  location?: string;
  createdAt: string;
}

export interface Zone {
  id: string;
  name: string;
  type: "boundary" | "crop";
  status: "normal" | "alert";
  sensorIds: string[];
  cameraId?: string; // Assigned camera ID
  polygonPoints?: Point[];
  bufferPolygonPoints?: Point[];
  bufferDistanceMeters?: number; // Outer offset boundary distance (default: 20m)
  enableBufferZone?: boolean;
  color?: string;
  sensitivity?: number; // 1 to 100 for OpenCV intrusion threshold
  cameraSource?: string;
}

export interface Detection {
  id: string;
  zoneId: string;
  animalClass: AnimalClass;
  confidence: number;
  imageUrl: string;
  deterrentActivated: boolean;
  timestamp: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: "farmer" | "admin";
  suspended?: boolean;
  notificationPrefs: { inApp: boolean; email: boolean; sms: boolean };
}

export const severityFor = (a: AnimalClass): Severity => {
  if (a === "elephant" || a === "wild_boar") return "critical";
  if (a === "bird" || a === "monkey") return "warning";
  return "info";
};

export const animalLabel: Record<AnimalClass, string> = {
  elephant: "Elephant",
  deer: "Deer",
  cow: "Cow",
  wild_boar: "Wild Boar",
  monkey: "Monkey",
  bird: "Bird",
  human: "Human",
};

export const zones: Zone[] = [
  {
    id: "z1",
    name: "North Paddy Field",
    type: "crop",
    status: "alert",
    sensorIds: ["CAM-01", "PIR-01"],
    color: "#22c55e",
    sensitivity: 40,
    polygonPoints: [
      { x: 0.15, y: 0.2 },
      { x: 0.85, y: 0.2 },
      { x: 0.75, y: 0.7 },
      { x: 0.25, y: 0.7 },
    ],
  },
  {
    id: "z2",
    name: "East Boundary Fence",
    type: "boundary",
    status: "normal",
    sensorIds: ["CAM-02"],
    color: "#ef4444",
    sensitivity: 60,
    polygonPoints: [
      { x: 0.1, y: 0.15 },
      { x: 0.9, y: 0.15 },
      { x: 0.9, y: 0.85 },
      { x: 0.1, y: 0.85 },
    ],
  },
  {
    id: "z3",
    name: "Mango Orchard",
    type: "crop",
    status: "normal",
    sensorIds: ["CAM-03", "PIR-02"],
    color: "#f59e0b",
    sensitivity: 50,
    polygonPoints: [
      { x: 0.2, y: 0.25 },
      { x: 0.8, y: 0.25 },
      { x: 0.65, y: 0.8 },
      { x: 0.35, y: 0.8 },
    ],
  },
  {
    id: "z4",
    name: "South Sugarcane",
    type: "crop",
    status: "alert",
    sensorIds: ["CAM-04"],
    color: "#10b981",
  },
  {
    id: "z5",
    name: "West Boundary",
    type: "boundary",
    status: "normal",
    sensorIds: ["CAM-05", "PIR-03"],
    color: "#3b82f6",
  },
  {
    id: "z6",
    name: "Vegetable Plot",
    type: "crop",
    status: "normal",
    sensorIds: ["CAM-06"],
    color: "#8b5cf6",
  },
  {
    id: "z7",
    name: "River Bank",
    type: "boundary",
    status: "normal",
    sensorIds: ["CAM-07", "PIR-04"],
    color: "#ec4899",
  },
  {
    id: "z8",
    name: "Banana Grove",
    type: "crop",
    status: "normal",
    sensorIds: ["CAM-08"],
    color: "#06b6d4",
  },
];

const ZONES_STORAGE_KEY = "cropguard_zones_v1";

export function getStoredZones(): Zone[] {
  if (typeof window === "undefined") return zones;
  try {
    const data = localStorage.getItem(ZONES_STORAGE_KEY);
    if (!data) return zones;
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : zones;
  } catch (err) {
    console.error("Failed to load stored zones:", err);
    return zones;
  }
}

export function saveStoredZones(updatedZones: Zone[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ZONES_STORAGE_KEY, JSON.stringify(updatedZones));
  } catch (err) {
    console.error("Failed to save zones to storage:", err);
  }
}

const animalPool: AnimalClass[] = [
  "elephant",
  "wild_boar",
  "wild_boar",
  "deer",
  "cow",
  "monkey",
  "monkey",
  "bird",
  "bird",
  "bird",
  "human",
];

const seededRandom = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

const rand = seededRandom(42);

const IMAGE_URLS: Record<AnimalClass, string> = {
  elephant: "https://images.unsplash.com/photo-1546182990-dffeafbe841d?w=800",
  deer: "https://images.unsplash.com/photo-1484406566174-9da000fda645?w=800",
  cow: "https://images.unsplash.com/photo-1500595046743-cd271d694d30?w=800",
  wild_boar: "https://images.unsplash.com/photo-1591824242438-3f0f1657c1aa?w=800",
  monkey: "https://images.unsplash.com/photo-1540573133985-87b6da6d54a9?w=800",
  bird: "https://images.unsplash.com/photo-1444464666168-49d633b86797?w=800",
  human: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=800",
};

export const detections: Detection[] = Array.from({ length: 42 }, (_, i) => {
  const animalClass = animalPool[Math.floor(rand() * animalPool.length)];
  const zone = zones[Math.floor(rand() * zones.length)];
  const daysAgo = Math.floor(rand() * 30);
  const hours = Math.floor(rand() * 24);
  const mins = Math.floor(rand() * 60);
  const ts = new Date();
  ts.setDate(ts.getDate() - daysAgo);
  ts.setHours(hours, mins, 0, 0);
  return {
    id: `d${i + 1}`,
    zoneId: zone.id,
    animalClass,
    confidence: Math.round((0.65 + rand() * 0.34) * 100) / 100,
    imageUrl: IMAGE_URLS[animalClass],
    deterrentActivated: severityFor(animalClass) !== "info" && rand() > 0.3,
    timestamp: ts.toISOString(),
  };
}).sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));

export const users: User[] = [
  {
    id: "u1",
    name: "Ravi Kumar",
    email: "ravi@farm.io",
    role: "farmer",
    notificationPrefs: { inApp: true, email: true, sms: false },
  },
  {
    id: "u2",
    name: "Meena Patel",
    email: "meena@farm.io",
    role: "farmer",
    notificationPrefs: { inApp: true, email: false, sms: true },
  },
  {
    id: "u3",
    name: "Arjun Singh",
    email: "arjun@farm.io",
    role: "farmer",
    notificationPrefs: { inApp: true, email: true, sms: true },
  },
  {
    id: "u4",
    name: "Lakshmi Rao",
    email: "lakshmi@farm.io",
    role: "farmer",
    suspended: true,
    notificationPrefs: { inApp: true, email: true, sms: false },
  },
  {
    id: "u5",
    name: "Vikram Iyer",
    email: "vikram@farm.io",
    role: "farmer",
    notificationPrefs: { inApp: false, email: true, sms: false },
  },
  {
    id: "admin1",
    name: "System Admin",
    email: "admin@farm.io",
    role: "admin",
    notificationPrefs: { inApp: true, email: true, sms: true },
  },
];

export const severityColor = (s: Severity) => {
  if (s === "critical") return "bg-status-critical text-white";
  if (s === "warning") return "bg-status-warning text-white";
  return "bg-status-info text-white";
};

export const seedCameras: CameraDevice[] = [
  {
    id: "cam-default",
    name: "Default System Camera (Laptop Webcam)",
    type: "default_webcam",
    status: "online",
    zoneId: "z1",
    resolution: "720p (1280x720)",
    fps: 30,
    fov: "78° Standard",
    location: "Main Monitoring Station",
    createdAt: new Date().toISOString(),
  },
  {
    id: "cam-north-01",
    name: "North Paddy IP Camera",
    type: "ip_camera",
    status: "online",
    zoneId: "z1",
    resolution: "1080p (1920x1080)",
    ipAddress: "192.168.1.101",
    fps: 30,
    fov: "110° Wide Angle",
    location: "North Field Pole A",
    createdAt: new Date().toISOString(),
  },
  {
    id: "cam-east-02",
    name: "East Fence RTSP Stream",
    type: "rtsp_stream",
    status: "online",
    zoneId: "z2",
    resolution: "1080p (1920x1080)",
    ipAddress: "rtsp://admin:pass@192.168.1.102:554/live",
    fps: 25,
    fov: "90° Night Vision",
    location: "East Boundary Fence",
    createdAt: new Date().toISOString(),
  },
  {
    id: "cam-mango-03",
    name: "Mango Orchard USB Cam",
    type: "usb_camera",
    status: "online",
    zoneId: "z3",
    resolution: "720p (1280x720)",
    fps: 30,
    fov: "85° Wide Angle",
    location: "Mango Orchard Post 3",
    createdAt: new Date().toISOString(),
  },
];

const CAMERAS_STORAGE_KEY = "cropguard_cameras_v1";

export function getStoredCameras(): CameraDevice[] {
  if (typeof window === "undefined") return seedCameras;
  try {
    const data = localStorage.getItem(CAMERAS_STORAGE_KEY);
    if (!data) return seedCameras;
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : seedCameras;
  } catch (err) {
    console.error("Failed to load stored cameras:", err);
    return seedCameras;
  }
}

export function saveStoredCameras(updatedCameras: CameraDevice[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CAMERAS_STORAGE_KEY, JSON.stringify(updatedCameras));
  } catch (err) {
    console.error("Failed to save cameras to storage:", err);
  }
}


export const zoneById = (id: string) => zones.find((z) => z.id === id);
