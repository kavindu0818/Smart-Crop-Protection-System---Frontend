import { createFileRoute } from "@tanstack/react-router";
import { AdminUsersPage } from "@/pages";

export const Route = createFileRoute("/_app/admin/users")({
  head: () => ({
    meta: [
      { title: "User Management — CropGuard" },
      { name: "description", content: "Administer farmer accounts." },
      { property: "og:title", content: "User Management — CropGuard" },
      { property: "og:description", content: "Administer farmer accounts." },
    ],
  }),
  component: AdminUsersPage,
});
