import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { users as seedUsers, type User } from "@/lib/mock-data";
import { Search, UserX, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/admin/users")({
  head: () => ({
    meta: [
      { title: "User Management — CropGuard" },
      { name: "description", content: "Administer farmer accounts." },
      { property: "og:title", content: "User Management — CropGuard" },
      { property: "og:description", content: "Administer farmer accounts." },
    ],
  }),
  component: AdminUsers,
});

function AdminUsers() {
  const [q, setQ] = useState("");
  const [list, setList] = useState<User[]>(seedUsers.filter((u) => u.role === "farmer"));

  const filtered = useMemo(
    () =>
      list.filter(
        (u) =>
          u.name.toLowerCase().includes(q.toLowerCase()) ||
          u.email.toLowerCase().includes(q.toLowerCase()),
      ),
    [list, q],
  );

  const toggleSuspend = (id: string) => {
    setList((prev) => prev.map((u) => (u.id === id ? { ...u, suspended: !u.suspended } : u)));
    toast.success("Account status updated");
  };

  const remove = (id: string) => {
    setList((prev) => prev.filter((u) => u.id !== id));
    toast.success("Account deleted");
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or email..."
            className="pl-9"
          />
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="hidden md:block">
          <table className="w-full text-sm">
            <thead className="bg-brand-700 text-white">
              <tr>
                <th className="px-4 py-2.5 text-left font-semibold">Name</th>
                <th className="px-4 py-2.5 text-left font-semibold">Email</th>
                <th className="px-4 py-2.5 text-left font-semibold">Status</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-t border-border hover:bg-brand-50">
                  <td className="px-4 py-2.5 font-medium">{u.name}</td>
                  <td className="px-4 py-2.5 text-muted-foreground">{u.email}</td>
                  <td className="px-4 py-2.5">
                    <span
                      className={
                        u.suspended
                          ? "rounded-md bg-status-warning px-2 py-0.5 text-xs font-semibold text-white"
                          : "rounded-md bg-status-success px-2 py-0.5 text-xs font-semibold text-white"
                      }
                    >
                      {u.suspended ? "Suspended" : "Active"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" onClick={() => toggleSuspend(u.id)}>
                        <UserX className="mr-1 h-3.5 w-3.5" />
                        {u.suspended ? "Unsuspend" : "Suspend"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => remove(u.id)}
                        className="text-status-critical"
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 p-3 md:hidden">
          {filtered.map((u) => (
            <div key={u.id} className="rounded-md border border-border bg-white p-3">
              <div className="text-sm font-semibold">{u.name}</div>
              <div className="text-xs text-muted-foreground">{u.email}</div>
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-11 flex-1"
                  onClick={() => toggleSuspend(u.id)}
                >
                  {u.suspended ? "Unsuspend" : "Suspend"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-11 flex-1 text-status-critical"
                  onClick={() => remove(u.id)}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
