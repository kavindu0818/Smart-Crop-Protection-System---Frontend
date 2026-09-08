import { createFileRoute } from "@tanstack/react-router";
import { RegisterPage } from "@/pages";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create account — CropGuard" },
      { name: "description", content: "Register a new CropGuard farmer account." },
      { property: "og:title", content: "Create account — CropGuard" },
      { property: "og:description", content: "Register a new CropGuard account." },
    ],
  }),
  component: RegisterPage,
});
