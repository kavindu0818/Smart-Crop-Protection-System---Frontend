import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/pages";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [
      { title: "Account Settings — CropGuard" },
      {
        name: "description",
        content: "Update your profile, notification preferences, and alarm settings.",
      },
      { property: "og:title", content: "Account Settings — CropGuard" },
      { property: "og:description", content: "Update profile, notifications, and alarm settings." },
    ],
  }),
  component: SettingsPage,
});
