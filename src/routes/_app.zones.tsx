import { createFileRoute } from "@tanstack/react-router";
import { ZonesPage } from "@/pages";

export const Route = createFileRoute("/_app/zones")({
  head: () => ({
    meta: [
      { title: "Zone Management — CropGuard" },
      {
        name: "description",
        content: "Add, edit, and remove monitored zones using default camera & OpenCV.",
      },
      { property: "og:title", content: "Zone Management — CropGuard" },
      { property: "og:description", content: "Manage monitored boundary zones on your farm." },
    ],
  }),
  component: ZonesPage,
});
