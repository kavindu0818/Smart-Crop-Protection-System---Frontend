import { createFileRoute } from "@tanstack/react-router";
import { useState, useSyncExternalStore } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuthUser } from "@/lib/auth-store";
import { alarmStore, playAlarmSound, ALARM_SOUNDS } from "@/lib/alarm-store";
import { toast } from "sonner";
import { Bell, BellOff, Volume2, Play } from "lucide-react";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [
      { title: "Account Settings — CropGuard" },
      { name: "description", content: "Update your profile, notification preferences, and alarm settings." },
      { property: "og:title", content: "Account Settings — CropGuard" },
      { property: "og:description", content: "Update profile, notifications, and alarm settings." },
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

  // Reactive alarm settings from the store
  const alarmSettings = useSyncExternalStore(
    (cb) => alarmStore.subscribe(cb),
    () => alarmStore.getSettings(),
    () => alarmStore.getSettings(),
  );

  const handleAlarmToggle = (enabled: boolean) => {
    alarmStore.updateSettings({ enabled });
    toast.success(enabled ? "Alarm enabled" : "Alarm disabled");
  };

  const handleSoundChange = (val: string) => {
    alarmStore.updateSettings({ soundIndex: Number(val) });
  };

  const handleVolumeChange = (vals: number[]) => {
    alarmStore.updateSettings({ volume: vals[0] / 100 });
  };

  const handlePreviewSound = () => {
    playAlarmSound(alarmSettings.soundIndex, alarmSettings.volume);
    toast.success(`Playing preview: ${ALARM_SOUNDS[alarmSettings.soundIndex].label}`);
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Profile Card */}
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

      {/* Change Password Card */}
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

      {/* Notification Preferences Card */}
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

      {/* ─── Alarm Settings Card ────────────────────────────────────────────── */}
      <Card className="p-5 lg:col-span-2">
        <div className="flex items-center gap-3 mb-1">
          {alarmSettings.enabled ? (
            <Bell className="h-5 w-5 text-brand-700" />
          ) : (
            <BellOff className="h-5 w-5 text-muted-foreground" />
          )}
          <h2 className="text-sm font-semibold text-foreground">Alarm Settings</h2>
          <span className="ml-auto">
            <Switch
              id="alarm-enabled"
              checked={alarmSettings.enabled}
              onCheckedChange={handleAlarmToggle}
            />
          </span>
        </div>
        <p className="text-xs text-muted-foreground mb-5">
          When an animal is detected by the AI model, an alarm will sound automatically. Alerts
          persist for 5 minutes and remain visible across page navigation.
        </p>

        <div
          className={`flex flex-col gap-5 transition-opacity duration-200 ${alarmSettings.enabled ? "opacity-100" : "opacity-40 pointer-events-none"}`}
        >
          {/* Alarm Sound Selector */}
          <div className="grid gap-1.5">
            <Label htmlFor="alarm-sound">Alarm Sound</Label>
            <div className="flex gap-2">
              <Select
                value={String(alarmSettings.soundIndex)}
                onValueChange={handleSoundChange}
              >
                <SelectTrigger id="alarm-sound" className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ALARM_SOUNDS.map((s, idx) => (
                    <SelectItem key={s.id} value={String(idx)}>
                      {idx + 1}. {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                onClick={handlePreviewSound}
                className="shrink-0 gap-1.5"
                aria-label="Preview alarm sound"
              >
                <Play className="h-4 w-4" />
                Preview
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Selected: <span className="font-medium">{ALARM_SOUNDS[alarmSettings.soundIndex].label}</span>
            </p>
          </div>

          {/* Volume Slider */}
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="alarm-volume" className="flex items-center gap-1.5">
                <Volume2 className="h-4 w-4" />
                Volume
              </Label>
              <span className="text-sm font-medium text-foreground">
                {Math.round(alarmSettings.volume * 100)}%
              </span>
            </div>
            <Slider
              id="alarm-volume"
              min={0}
              max={100}
              step={5}
              value={[Math.round(alarmSettings.volume * 100)]}
              onValueChange={handleVolumeChange}
              className="mt-1"
            />
          </div>

          {/* Sound Preview Cards */}
          <div>
            <Label className="mb-2 block text-xs text-muted-foreground">
              Available alarm sounds — click any to preview
            </Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {ALARM_SOUNDS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    alarmStore.updateSettings({ soundIndex: idx });
                    playAlarmSound(idx, alarmSettings.volume);
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-lg border-2 p-3 text-xs font-medium transition-colors ${
                    alarmSettings.soundIndex === idx
                      ? "border-brand-700 bg-brand-50 text-brand-900"
                      : "border-border bg-white text-foreground hover:border-brand-300 hover:bg-brand-50"
                  }`}
                >
                  <Bell
                    className={`h-5 w-5 ${alarmSettings.soundIndex === idx ? "text-brand-700" : "text-muted-foreground"}`}
                  />
                  <span className="text-center leading-tight">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {!alarmSettings.enabled && (
          <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <strong>Alarm is disabled.</strong> You will not hear any sound when animals are
            detected. Alert banners will still be shown on screen.
          </div>
        )}
      </Card>
    </div>
  );
}
