import { createFileRoute } from "@tanstack/react-router";
import { ReportsPage } from "@/pages";

export const Route = createFileRoute("/_app/reports")({
  head: () => ({
    meta: [
      { title: "Reports — CropGuard" },
      { name: "description", content: "Generate zone-level detection reports." },
      { property: "og:title", content: "Reports — CropGuard" },
      { property: "og:description", content: "Generate detection reports by zone." },
    ],
  }),
  component: ReportsPage,
});
