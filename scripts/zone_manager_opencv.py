"""
CropGuard Pro - OpenCV Default Camera Zone Manager (Desktop Python Edition)

This interactive script uses OpenCV (cv2) and your default system camera (device 0)
to set up and manage farm land boundaries with automatic 20m outer perimeter offsets.

Features:
- Live default camera stream (`cv2.VideoCapture(0)`)
- Mouse click to place land boundary polygon points
- Automatic 20-meter outer boundary polygon generator
- Real-time OpenCV dual-polygon mask rendering
- Motion and intrusion detection inside land & 20m buffer zones
- Save zone configurations to `zones_config.json`

Usage:
    python scripts/zone_manager_opencv.py

Controls:
    Left Click: Place polygon point
    Right Click / Drag: Select / move point
    'c': Clear current polygon points
    's': Save zone configuration to zones_config.json
    'm': Toggle Motion/Intrusion Detection Mode
    'v': Toggle OpenCV Binary Mask Preview Mode
    'q' / ESC: Quit
"""

import json
import math
import os
import sys
import time
import numpy as np

try:
    import cv2
except ImportError:
    print("[ERROR] OpenCV (cv2) is not installed. Please install it using: pip install opencv-python")
    sys.exit(1)

CONFIG_FILE = os.path.join(os.path.dirname(__file__), "zones_config.json")

# Global state for OpenCV mouse callback
current_points = []
drag_index = -1
hover_index = -1

def calculate_offset_polygon(pts, offset_px=35):
    """Calculates an outer offset polygon 20m (scaled px) away from land points."""
    if len(pts) < 3:
        return []
    
    n = len(pts)
    # Check polygon winding orientation
    area = 0.0
    for i in range(n):
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        area += (p2[0] - p1[0]) * (p2[1] + p1[1])
    is_clockwise = area > 0

    normals = []
    for i in range(n):
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        dx = p2[0] - p1[0]
        dy = p2[1] - p1[1]
        length = math.hypot(dx, dy) or 1.0
        dx /= length
        dy /= length
        nx = -dy if is_clockwise else dy
        ny = dx if is_clockwise else -dx
        normals.append((nx, ny))

    offset_pts = []
    for i in range(n):
        p = pts[i]
        n_prev = normals[(i + n - 1) % n]
        n_curr = normals[i]

        bx = n_prev[0] + n_curr[0]
        by = n_prev[1] + n_curr[1]
        b_len = math.hypot(bx, by)

        if b_len < 1e-4:
            offset_pts.append((int(p[0] + n_curr[0] * offset_px), int(p[1] + n_curr[1] * offset_px)))
            continue

        bx /= b_len
        by /= b_len
        dot = bx * n_curr[0] + by * n_curr[1]
        miter_scale = min(2.5, max(1.0, 1.0 / (dot or 1.0)))
        d = offset_px * miter_scale

        offset_pts.append((int(p[0] + bx * d), int(p[1] + by * d)))

    return offset_pts

def mouse_callback(event, x, y, flags, param):
    global current_points, drag_index, hover_index
    RADIUS = 14

    if event == cv2.EVENT_LBUTTONDOWN:
        clicked_vertex = False
        for i, (px, py) in enumerate(current_points):
            if (px - x) ** 2 + (py - y) ** 2 <= RADIUS ** 2:
                drag_index = i
                clicked_vertex = True
                break
        if not clicked_vertex:
            current_points.append((x, y))

    elif event == cv2.EVENT_MOUSEMOVE:
        hover_index = -1
        for i, (px, py) in enumerate(current_points):
            if (px - x) ** 2 + (py - y) ** 2 <= RADIUS ** 2:
                hover_index = i
                break
        if flags & cv2.EVENT_FLAG_LBUTTON and drag_index != -1:
            current_points[drag_index] = (x, y)

    elif event == cv2.EVENT_LBUTTONUP:
        drag_index = -1

    elif event == cv2.EVENT_RBUTTONDOWN:
        for i, (px, py) in enumerate(current_points):
            if (px - x) ** 2 + (py - y) ** 2 <= RADIUS ** 2:
                current_points.pop(i)
                break

def load_existing_zones():
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r") as f:
                return json.load(f)
        except Exception as e:
            print(f"[WARN] Error reading {CONFIG_FILE}: {e}")
    return []

def save_zones(zones_list):
    try:
        with open(CONFIG_FILE, "w") as f:
            json.dump(zones_list, f, indent=2)
        print(f"[SUCCESS] Saved {len(zones_list)} zones to {CONFIG_FILE}")
    except Exception as e:
        print(f"[ERROR] Failed to save zones: {e}")

def main():
    global current_points
    
    print("=" * 60)
    print("      CropGuard - OpenCV Camera Dual-Boundary Setup")
    print("=" * 60)
    print("Attempting to open default camera (Device 0)...")
    
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        print("[ERROR] Could not open default camera (Device 0). Please check webcam.")
        return

    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

    window_name = "CropGuard OpenCV Dual Boundary Setup"
    cv2.namedWindow(window_name, cv2.WINDOW_AUTOSIZE)
    cv2.setMouseCallback(window_name, mouse_callback)

    saved_zones = load_existing_zones()
    motion_mode = False
    mask_mode = False

    ret, prev_frame = cap.read()
    if not ret:
        print("[ERROR] Cannot read frame from camera.")
        cap.release()
        return

    prev_gray = cv2.cvtColor(prev_frame, cv2.COLOR_BGR2GRAY)
    prev_gray = cv2.GaussianBlur(prev_gray, (21, 21), 0)

    print("\nControls:")
    print("  [Left Click]   : Add / Move land boundary point")
    print("  [Right Click]  : Delete point")
    print("  [c]            : Clear points")
    print("  [s]            : Save land & 20m outer boundary zone")
    print("  [m]            : Toggle Motion Detection")
    print("  [v]            : Toggle OpenCV Binary Mask Preview Mode")
    print("  [q] / [ESC]    : Exit\n")

    while True:
        ret, frame = cap.read()
        if not ret:
            time.sleep(0.05)
            continue

        h, w, _ = frame.shape
        display = frame.copy()

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        gray = cv2.GaussianBlur(gray, (21, 21), 0)
        
        land_intrusion = False
        buffer_intrusion = False

        buffer_pts = calculate_offset_polygon(current_points, offset_px=int(w * 0.04))

        if motion_mode and len(current_points) >= 3:
            frame_delta = cv2.absdiff(prev_gray, gray)
            thresh = cv2.threshold(frame_delta, 25, 255, cv2.THRESH_BINARY)[1]
            thresh = cv2.dilate(thresh, None, iterations=2)

            contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            pts_np = np.array(current_points, np.int32).reshape((-1, 1, 2))
            bpts_np = np.array(buffer_pts, np.int32).reshape((-1, 1, 2)) if len(buffer_pts) >= 3 else None

            for cnt in contours:
                if cv2.contourArea(cnt) < 800:
                    continue
                M = cv2.moments(cnt)
                if M["m00"] != 0:
                    cx = int(M["m10"] / M["m00"])
                    cy = int(M["m01"] / M["m00"])
                    
                    if cv2.pointPolygonTest(pts_np, (cx, cy), False) >= 0:
                        land_intrusion = True
                        cv2.circle(display, (cx, cy), 6, (0, 0, 255), -1)
                    elif bpts_np is not None and cv2.pointPolygonTest(bpts_np, (cx, cy), False) >= 0:
                        buffer_intrusion = True
                        cv2.circle(display, (cx, cy), 6, (0, 165, 255), -1)

        prev_gray = gray.copy()

        # Render active drawing polygons
        if len(current_points) >= 3:
            # Outer 20m Boundary Offset (Dashed/Yellow line)
            if len(buffer_pts) >= 3:
                bpts_arr = np.array(buffer_pts, np.int32).reshape((-1, 1, 2))
                cv2.polylines(display, [bpts_arr], True, (0, 215, 255), 2, cv2.LINE_AA)
                cv2.putText(display, "+20m Outer Boundary Offset", (buffer_pts[0][0] + 5, buffer_pts[0][1] - 5),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 215, 255), 1)

            # Primary Land Boundary (Solid green/red line)
            pts_arr = np.array(current_points, np.int32).reshape((-1, 1, 2))
            overlay = display.copy()
            color = (0, 0, 255) if land_intrusion else (0, 255, 0)
            cv2.fillPoly(overlay, [pts_arr], color)
            cv2.addWeighted(overlay, 0.25, display, 0.75, 0, display)
            cv2.polylines(display, [pts_arr], True, color, 3)

        # Draw handles
        for idx, pt in enumerate(current_points):
            pt_color = (0, 255, 255) if idx == hover_index else (255, 255, 0)
            cv2.circle(display, pt, 6, pt_color, -1)
            cv2.putText(display, f"P{idx+1}", (pt[0] + 8, pt[1] - 8),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)

        # Binary Mask View mode
        if mask_mode and len(current_points) >= 3:
            mask = np.zeros((h, w), dtype=np.uint8)
            if len(buffer_pts) >= 3:
                bpts_arr = np.array(buffer_pts, np.int32).reshape((-1, 1, 2))
                cv2.fillPoly(mask, [bpts_arr], 100)
            pts_arr = np.array(current_points, np.int32).reshape((-1, 1, 2))
            cv2.fillPoly(mask, [pts_arr], 255)
            
            mask_colored = cv2.cvtColor(mask, cv2.COLOR_GRAY2BGR)
            display = cv2.addWeighted(display, 0.4, mask_colored, 0.6, 0)
            cv2.putText(display, "OPENCV DUAL MASK (LAND + 20M OFFSET)", (20, 70),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)

        # Status Bar
        cv2.rectangle(display, (10, 10), (480, 95), (0, 0, 0), -1)
        cv2.putText(display, f"Default Camera (0) | Resolution: {w}x{h}", (20, 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.48, (255, 255, 255), 1)
        cv2.putText(display, f"Land Vertices: {len(current_points)} | Auto 20m Boundary Offset: ACTIVE", (20, 50),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 255), 1)

        if land_intrusion:
            cv2.putText(display, "[CRITICAL] PRIMARY LAND INTRUSION DETECTED!", (20, 78),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 255), 2)
        elif buffer_intrusion:
            cv2.putText(display, "[WARNING] MOTION IN 20M OUTER BOUNDARY!", (20, 78),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 165, 255), 2)
        else:
            cv2.putText(display, "Status: Monitoring Active" if motion_mode else "Status: Click points to set land boundary", (20, 78),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.48, (0, 255, 0) if motion_mode else (200, 200, 200), 1)

        cv2.imshow(window_name, display)

        key = cv2.waitKey(1) & 0xFF
        if key == ord('q') or key == 27:
            break
        elif key == ord('c'):
            current_points.clear()
        elif key == ord('m'):
            motion_mode = not motion_mode
        elif key == ord('v'):
            mask_mode = not mask_mode
        elif key == ord('s'):
            if len(current_points) < 3:
                print("[WARN] Need at least 3 points for land boundary.")
            else:
                norm_land = [{"x": round(pt[0] / w, 4), "y": round(pt[1] / h, 4)} for pt in current_points]
                norm_buffer = [{"x": round(pt[0] / w, 4), "y": round(pt[1] / h, 4)} for pt in buffer_pts]
                new_zone = {
                    "id": f"zone_{int(time.time())}",
                    "name": f"Land Zone {len(saved_zones) + 1}",
                    "type": "boundary",
                    "status": "normal",
                    "sensorIds": ["DEFAULT_CAM_0"],
                    "polygonPoints": norm_land,
                    "bufferPolygonPoints": norm_buffer,
                    "bufferDistanceMeters": 20,
                    "enableBufferZone": True,
                    "color": "#22c55e",
                    "sensitivity": 50,
                    "cameraSource": "Default System Camera (0)"
                }
                saved_zones.append(new_zone)
                save_zones(saved_zones)
                current_points.clear()

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    main()
