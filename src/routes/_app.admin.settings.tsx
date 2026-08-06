import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/admin/settings")({
  head: () => ({
    meta: [
      { title: "System Settings — CropGuard" },
      { name: "description", content: "System-wide defaults for detection alerts." },
      { property: "og:title", content: "System Settings — CropGuard" },
      { property: "og:description", content: "System defaults for alerts." },
    ],
  }),
  component: AdminSettings,
});

function AdminSettings() {
  const [cooldown, setCooldown] = useState(15);
  const [confidence, setConfidence] = useState(0.7);
  const [retention, setRetention] = useState(90);
  const [autoDeter, setAutoDeter] = useState(true);

  return (
    <Card className="max-w-2xl p-5">
      <h2 className="text-sm font-semibold text-foreground">System defaults</h2>
      <p className="text-xs text-muted-foreground">Applied to all farmer accounts.</p>
      <div className="mt-4 flex flex-col gap-4">
        <div>
          <Label htmlFor="cd">Alert cool-down (minutes)</Label>
          <Input
            id="cd"
            type="number"
            value={cooldown}
            onChange={(e) => setCooldown(+e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="cf">Minimum confidence threshold</Label>
          <Input
            id="cf"
            type="number"
            step="0.05"
            min="0"
            max="1"
            value={confidence}
            onChange={(e) => setConfidence(+e.target.value)}
            className="mt-1"
          />
        </div>
        <div>
          <Label htmlFor="rt">Detection retention (days)</Label>
          <Input
            id="rt"
            type="number"
            value={retention}
            onChange={(e) => setRetention(+e.target.value)}
            className="mt-1"
          />
        </div>
        <label className="flex min-h-11 items-center justify-between rounded-md border border-border bg-white px-4 py-3">
          <div>
            <div className="text-sm font-medium">Auto-activate deterrent</div>
            <div className="text-xs text-muted-foreground">
              Trigger deterrent on critical detections.
            </div>
          </div>
          <Switch checked={autoDeter} onCheckedChange={setAutoDeter} />
        </label>
        <Button
          onClick={() => toast.success("System settings saved")}
          className="bg-brand-700 hover:bg-brand-500"
        >
          Save changes
        </Button>
      </div>
    </Card>
  );
}
