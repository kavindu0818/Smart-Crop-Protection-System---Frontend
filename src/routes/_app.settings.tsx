import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuthUser } from "@/lib/auth-store";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [
      { title: "Account Settings — CropGuard" },
      { name: "description", content: "Update your profile and notification preferences." },
      { property: "og:title", content: "Account Settings — CropGuard" },
      { property: "og:description", content: "Update profile and notifications." },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const user = useAuthUser();
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState("+91 98765 43210");
  const [prefs, setPrefs] = useState(
    user?.notificationPrefs || { inApp: true, email: true, sms: false },
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground">Profile</h2>
        <div className="mt-4 flex flex-col gap-3">
          <div>
            <Label htmlFor="pn">Name</Label>
            <Input
              id="pn"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="pe">Email</Label>
            <Input
              id="pe"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="pp">Phone</Label>
            <Input
              id="pp"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1"
            />
          </div>
          <Button
            onClick={() => toast.success("Profile updated")}
            className="mt-2 bg-brand-700 hover:bg-brand-500"
          >
            Save profile
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground">Change password</h2>
        <div className="mt-4 flex flex-col gap-3">
          <div>
            <Label htmlFor="cp">Current password</Label>
            <Input id="cp" type="password" className="mt-1" />
          </div>
          <div>
            <Label htmlFor="np">New password</Label>
            <Input id="np" type="password" className="mt-1" />
          </div>
          <div>
            <Label htmlFor="rp">Repeat new password</Label>
            <Input id="rp" type="password" className="mt-1" />
          </div>
          <Button
            onClick={() => toast.success("Password updated")}
            className="mt-2 bg-brand-700 hover:bg-brand-500"
          >
            Update password
          </Button>
        </div>
      </Card>

      <Card className="p-5 lg:col-span-2">
        <h2 className="text-sm font-semibold text-foreground">Notification preferences</h2>
        <p className="text-xs text-muted-foreground">Choose how you receive alerts per channel.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {(["inApp", "email", "sms"] as const).map((k) => (
            <label
              key={k}
              className="flex min-h-11 items-center justify-between rounded-md border border-border bg-white px-4 py-3"
            >
              <span className="text-sm font-medium capitalize">
                {k === "inApp" ? "In-app" : k.toUpperCase()}
              </span>
              <Switch checked={prefs[k]} onCheckedChange={(v) => setPrefs({ ...prefs, [k]: v })} />
            </label>
          ))}
        </div>
        <Button
          onClick={() => toast.success("Notification preferences saved")}
          className="mt-4 bg-brand-700 hover:bg-brand-500"
        >
          Save preferences
        </Button>
      </Card>
    </div>
  );
}
