import { createFileRoute } from "@tanstack/react-router";
import { LoginPage } from "@/pages";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — CropGuard" },
      { name: "description", content: "Sign in to the Smart Crop Protection dashboard." },
      { property: "og:title", content: "Sign in — CropGuard" },
      { property: "og:description", content: "Sign in to CropGuard." },
    ],
  }),
  component: LoginPage,
});
