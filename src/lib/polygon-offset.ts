import type { Point } from "./mock-data";

/**
 * Calculates an offset polygon parallel to an input boundary polygon by a specified distance in meters.
 * @param points Original land boundary polygon points (normalized 0..1)
 * @param offsetMeters Distance in meters to expand outward (default: 20 meters)
 * @returns Array of offset polygon points
 */
export function generateOffsetPolygon(points: Point[], offsetMeters: number = 20): Point[] {
  if (!points || points.length < 3) return [];

  // Convert meters to normalized screen units (approx 100m full field = 1.0 screen units)
  const offset = offsetMeters * 0.005;

  const n = points.length;

  // Determine polygon orientation (Clockwise vs Counter-Clockwise)
  let areaSum = 0;
  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    areaSum += (p2.x - p1.x) * (p2.y + p1.y);
  }
  const isClockwise = areaSum > 0;

  // Calculate outward unit normal for each polygon segment
  const normals: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    let dx = p2.x - p1.x;
    let dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;

    // Outward normal vector
    const nx = isClockwise ? -dy : dy;
    const ny = isClockwise ? dx : -dx;
    normals.push({ x: nx, y: ny });
  }

  // Calculate offset corner vertices along edge bisector vectors
  const offsetPoints: Point[] = [];
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const nPrev = normals[(i + n - 1) % n];
    const nCurr = normals[i];

    let bx = nPrev.x + nCurr.x;
    let by = nPrev.y + nCurr.y;
    const bLen = Math.hypot(bx, by);

    if (bLen < 1e-4) {
      offsetPoints.push({
        x: Math.max(0, Math.min(1, p.x + nCurr.x * offset)),
        y: Math.max(0, Math.min(1, p.y + nCurr.y * offset)),
      });
      continue;
    }

    bx /= bLen;
    by /= bLen;

    // Miter angle scaling factor (limited to 2.5x to prevent extreme spikes on acute angles)
    const dot = bx * nCurr.x + by * nCurr.y;
    const miterScale = Math.min(2.5, Math.max(1.0, 1 / (dot || 1)));
    const d = offset * miterScale;

    offsetPoints.push({
      x: Math.max(0, Math.min(1, p.x + bx * d)),
      y: Math.max(0, Math.min(1, p.y + by * d)),
    });
  }

  return offsetPoints;
}
