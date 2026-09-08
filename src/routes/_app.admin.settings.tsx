import { createFileRoute } from "@tanstack/react-router";
import { AdminSettingsPage } from "@/pages";

export const Route = createFileRoute("/_app/admin/settings")({
  head: () => ({
    meta: [
      { title: "System Settings — CropGuard" },
      { name: "description", content: "System-wide defaults for detection alerts." },
      { property: "og:title", content: "System Settings — CropGuard" },
      { property: "og:description", content: "System defaults for alerts." },
    ],
  }),
  component: AdminSettingsPage,
});
