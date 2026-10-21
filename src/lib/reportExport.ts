import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { animalLabel, severityFor } from "./constants";
import type { Detection } from "./types";

export interface ReportFilterOptions {
  zoneName: string;
  from?: string;
  to?: string;
}

export interface AnimalBreakdownItem {
  animal: string;
  count: number;
}

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  } catch {
    return isoString;
  }
}

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

/**
 * Exports detection report to CSV file and triggers browser download.
 */
export function exportReportToCSV(
  detections: Detection[],
  filters: ReportFilterOptions,
  byAnimal: AnimalBreakdownItem[]
): void {
  const now = new Date();
  const timestampStr = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const formattedNow = formatDate(now.toISOString());
  const dateRangeStr =
    filters.from || filters.to
      ? `${filters.from || "Beginning"} to ${filters.to || "Current"}`
      : "All time recorded";

  const totalDetections = detections.length;

  const rows: string[] = [];

  // Report metadata headers
  rows.push("CropGuard Smart Crop Protection System - Detection & Telemetry Report");
  rows.push(`Generated At,${escapeCsvCell(formattedNow)}`);
  rows.push(`Zone Filter,${escapeCsvCell(filters.zoneName)}`);
  rows.push(`Date Range,${escapeCsvCell(dateRangeStr)}`);
  rows.push(`Total Incursions,${totalDetections}`);
  rows.push("");

  // Summary by Species
  rows.push("--- SPECIES SUMMARY BREAKDOWN ---");
  rows.push("Species,Total Incursions,Percentage Share");
  if (byAnimal.length === 0) {
    rows.push("No detections found,0,0.0%");
  } else {
    byAnimal.forEach((b) => {
      const pct = totalDetections > 0 ? ((b.count / totalDetections) * 100).toFixed(1) + "%" : "0.0%";
      rows.push(`${escapeCsvCell(b.animal)},${b.count},${pct}`);
    });
  }
  rows.push("");

  // Detailed detection log
  rows.push("--- DETAILED DETECTION LOG ---");
  const headers = [
    "Incident ID",
    "Timestamp",
    "Zone Name",
    "Detected Area / Camera ROI",
    "Animal Species",
    "Confidence (%)",
    "Threat Severity",
    "Status",
    "Deterrent Activated",
  ];
  rows.push(headers.map(escapeCsvCell).join(","));

  detections.forEach((d) => {
    const species = d.animalName || animalLabel[d.animalClass] || d.animalClass;
    const severity = severityFor(d.animalClass).toUpperCase();
    const confPct = `${Math.round(d.confidence * 100)}%`;
    const area = d.detectedArea || "General Area";
    const deterrent = d.deterrentActivated ? "YES (Triggered)" : "NO";

    const row = [
      d.id,
      formatDate(d.timestamp),
      d.zoneName || d.zoneId,
      area,
      species,
      confPct,
      severity,
      d.status || "DETECTED",
      deterrent,
    ];
    rows.push(row.map(escapeCsvCell).join(","));
  });

  // UTF-8 BOM so Excel opens special characters correctly
  const csvContent = "\uFEFF" + rows.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  const zoneSafe = filters.zoneName.toLowerCase().replace(/[^a-z0-9]/g, "-");
  a.download = `cropguard-report-${zoneSafe}-${timestampStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Generates an executive PDF report and downloads it.
 */
export function exportReportToPDF(
  detections: Detection[],
  filters: ReportFilterOptions,
  byAnimal: AnimalBreakdownItem[]
): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const now = new Date();
  const formattedNow = formatDate(now.toISOString());
  const timestampStr = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const totalCount = detections.length;

  // Counts of interest
  const criticalCount = detections.filter(
    (d) => severityFor(d.animalClass) === "critical"
  ).length;
  const deterrentCount = detections.filter((d) => d.deterrentActivated).length;

  const dateRangeStr =
    filters.from || filters.to
      ? `${filters.from || "Beginning"} to ${filters.to || "Current"}`
      : "All time recorded";

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // 1. Header Banner
  doc.setFillColor(20, 83, 45); // #14532D Brand primary
  doc.rect(0, 0, pageWidth, 28, "F");

  // Accent stripe
  doc.setFillColor(34, 197, 94); // #22c55e Accent green
  doc.rect(0, 28, pageWidth, 2, "F");

  // Title text
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("CROPGUARD", 14, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Smart Crop Protection System — Wildlife Telemetry Report", 14, 20);

  // Top right badge
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("OFFICIAL REPORT", pageWidth - 14, 13, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(formattedNow, pageWidth - 14, 20, { align: "right" });

  let currentY = 36;

  // 2. Report Parameters & KPI Summary Cards
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 83, 45);
  doc.text("REPORT OVERVIEW", 14, currentY);
  currentY += 4;

  // Filter Details Box
  doc.setFillColor(243, 247, 244);
  doc.setDrawColor(200, 220, 205);
  doc.roundedRect(14, currentY, pageWidth - 28, 16, 2, 2, "FD");

  doc.setFontSize(9);
  doc.setTextColor(60, 70, 65);
  doc.setFont("helvetica", "bold");
  doc.text("Zone Scope:", 18, currentY + 6);
  doc.setFont("helvetica", "normal");
  doc.text(filters.zoneName, 42, currentY + 6);

  doc.setFont("helvetica", "bold");
  doc.text("Date Range:", 18, currentY + 12);
  doc.setFont("helvetica", "normal");
  doc.text(dateRangeStr, 42, currentY + 12);

  doc.setFont("helvetica", "bold");
  doc.text("Generated At:", pageWidth / 2 + 10, currentY + 6);
  doc.setFont("helvetica", "normal");
  doc.text(formattedNow, pageWidth / 2 + 36, currentY + 6);

  currentY += 21;

  // 3 KPI Metric Cards
  const cardWidth = (pageWidth - 28 - 8) / 3;
  const cardHeight = 18;

  // Card 1: Total Incursions
  doc.setFillColor(240, 253, 244); // light green
  doc.setDrawColor(187, 247, 208);
  doc.roundedRect(14, currentY, cardWidth, cardHeight, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(20, 83, 45);
  doc.text(String(totalCount), 18, currentY + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(70, 90, 80);
  doc.text("Total Incursions Detected", 18, currentY + 14);

  // Card 2: High Threat Incursions
  const card2X = 14 + cardWidth + 4;
  doc.setFillColor(254, 242, 242); // light red
  doc.setDrawColor(254, 202, 202);
  doc.roundedRect(card2X, currentY, cardWidth, cardHeight, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(185, 28, 28);
  doc.text(String(criticalCount), card2X + 4, currentY + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(120, 50, 50);
  doc.text("High Severity Threats (Elephant/Boar)", card2X + 4, currentY + 14);

  // Card 3: Deterrents Activated
  const card3X = 14 + (cardWidth + 4) * 2;
  doc.setFillColor(239, 246, 255); // light blue
  doc.setDrawColor(191, 219, 254);
  doc.roundedRect(card3X, currentY, cardWidth, cardHeight, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(29, 78, 216);
  doc.text(String(deterrentCount), card3X + 4, currentY + 8);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(50, 70, 110);
  doc.text("Deterrent Actions Triggered", card3X + 4, currentY + 14);

  currentY += cardHeight + 8;

  // 3. Species Breakdown Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 83, 45);
  doc.text("SPECIES BREAKDOWN", 14, currentY);
  currentY += 3;

  const speciesRows = byAnimal.map((b) => [
    b.animal,
    String(b.count),
    totalCount > 0 ? `${((b.count / totalCount) * 100).toFixed(1)}%` : "0%",
  ]);

  autoTable(doc, {
    startY: currentY,
    head: [["Species Detected", "Incursion Count", "Telemetry Share"]],
    body: speciesRows.length > 0 ? speciesRows : [["No detections within selected criteria", "-", "-"]],
    theme: "striped",
    headStyles: {
      fillColor: [20, 83, 45],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    styles: {
      fontSize: 8,
      cellPadding: 2,
    },
    margin: { left: 14, right: 14 },
  });

  const finalSpeciesY = (doc as any).lastAutoTable ? (doc as any).lastAutoTable.finalY + 8 : currentY + 30;

  // 4. Detailed Detection Log Table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(20, 83, 45);
  doc.text("DETAILED DETECTION LOG", 14, finalSpeciesY);

  const detectionRows = detections.map((d, idx) => {
    const species = d.animalName || animalLabel[d.animalClass] || d.animalClass;
    const severity = severityFor(d.animalClass).toUpperCase();
    const confPct = `${Math.round(d.confidence * 100)}%`;
    const area = d.detectedArea || "General Area";
    const detTriggered = d.deterrentActivated ? "YES" : "NO";

    return [
      String(idx + 1),
      formatDate(d.timestamp),
      d.zoneName || d.zoneId,
      area,
      species,
      confPct,
      severity,
      detTriggered,
    ];
  });

  autoTable(doc, {
    startY: finalSpeciesY + 3,
    head: [["#", "Timestamp", "Zone", "Detected Area", "Species", "Confidence", "Severity", "Deterrent"]],
    body: detectionRows.length > 0 ? detectionRows : [["-", "No detection records available", "-", "-", "-", "-", "-", "-"]],
    theme: "grid",
    headStyles: {
      fillColor: [22, 101, 52],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8,
    },
    styles: {
      fontSize: 7.5,
      cellPadding: 2,
    },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 36 },
      2: { cellWidth: 30 },
      3: { cellWidth: 30 },
      4: { cellWidth: 26 },
      5: { cellWidth: 20 },
      6: { cellWidth: 20 },
      7: { cellWidth: 16 },
    },
    margin: { left: 14, right: 14, bottom: 18 },
    didDrawPage: (data) => {
      // Footer on every page
      const pageNum = data.pageNumber;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(120, 130, 125);

      // Footer divider line
      doc.setDrawColor(220, 225, 220);
      doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

      doc.text(
        "CropGuard Autonomous Agricultural Defense System — For Insurance & Agricultural Forestry Record",
        14,
        pageHeight - 7
      );
      doc.text(`Page ${pageNum}`, pageWidth - 14, pageHeight - 7, { align: "right" });
    },
  });

  const zoneSafe = filters.zoneName.toLowerCase().replace(/[^a-z0-9]/g, "-");
  doc.save(`cropguard-report-${zoneSafe}-${timestampStr}.pdf`);
}
