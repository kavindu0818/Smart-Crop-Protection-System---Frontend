import { createFileRoute } from "@tanstack/react-router";
import { CamerasPage } from "@/pages";

export const Route = createFileRoute("/_app/cameras")({
  head: () => ({
    meta: [
      { title: "Camera Management — CropGuard" },
      {
        name: "description",
        content: "Register, manage, and assign cameras to monitored farm zones.",
      },
      { property: "og:title", content: "Camera Management — CropGuard" },
      {
        property: "og:description",
        content: "Configure IP cameras, RTSP streams, and USB webcams.",
      },
    ],
  }),
  component: CamerasPage,
});
