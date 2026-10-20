export type AnimalClass = "elephant" | "deer" | "cow" | "wild_boar" | "monkey" | "bird" | "human";

export type Severity = "critical" | "warning" | "info";

export interface Point {
  x: number;
  y: number;
}

export interface CameraDevice {
  id: string;
  name: string;
  type: "default_webcam" | "ip_camera" | "rtsp_stream" | "usb_camera" | "phone_camera" | string;
  status: "online" | "offline" | "maintenance" | string;
  zoneId?: string;
  resolution: string;
  ipAddress?: string;
  ipWebcamUrl?: string;
  fps?: number;
  fov?: string;
  location?: string;
  createdAt: string;
}

export interface Zone {
  id: string;
  name: string;
  type: "boundary" | "crop" | string;
  status: "normal" | "alert" | string;
  sensorIds: string[];
  cameraId?: string;
  cameraIp?: string;
  ipWebcamUrl?: string;
  polygonPoints?: Point[];
  bufferPolygonPoints?: Point[];
  bufferDistanceMeters?: number;
  enableBufferZone?: boolean;
  color?: string;
  sensitivity?: number;
  cameraSource?: string;
  imageUrl?: string;
}

export interface Detection {
  id: string;
  zoneId: string;
  zoneName?: string;
  animalClass: AnimalClass | string;
  animalName?: string;
  confidence: number;
  imageUrl: string;
  deterrentActivated: boolean;
  timestamp: string;
  status?: string;
  detectedArea?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: "farmer" | "admin" | string;
  phone?: string;
  suspended?: boolean;
  notificationPrefs?: { inApp: boolean; email: boolean; sms: boolean };
}
