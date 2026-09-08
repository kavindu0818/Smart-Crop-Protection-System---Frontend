import { createFileRoute } from "@tanstack/react-router";
import { MonitoringPage } from "@/pages";

export const Route = createFileRoute("/_app/monitoring")({
  head: () => ({
    meta: [
      { title: "Live Monitoring — CropGuard" },
      { name: "description", content: "Real-time detection stream across all farm zones." },
      { property: "og:title", content: "Live Monitoring — CropGuard" },
      { property: "og:description", content: "Real-time detection stream across zones." },
    ],
  }),
  component: MonitoringPage,
});
