import { createFileRoute } from "@tanstack/react-router";
import { DashboardPage } from "@/pages";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — CropGuard" },
      { name: "description", content: "Monitor farm zones, detections, and alerts in real time." },
      { property: "og:title", content: "Dashboard — CropGuard" },
      { property: "og:description", content: "Monitor farm zones, detections, and alerts." },
    ],
  }),
  component: DashboardPage,
});
