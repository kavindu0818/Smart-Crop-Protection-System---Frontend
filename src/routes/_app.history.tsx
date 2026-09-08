import { createFileRoute } from "@tanstack/react-router";
import { HistoryPage } from "@/pages";

export const Route = createFileRoute("/_app/history")({
  head: () => ({
    meta: [
      { title: "Alert History — CropGuard" },
      { name: "description", content: "Filter and inspect past intrusion detections." },
      { property: "og:title", content: "Alert History — CropGuard" },
      { property: "og:description", content: "Filter past intrusion detections." },
    ],
  }),
  component: HistoryPage,
});
