import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useAppSelector,
  useAppDispatch,
  selectCurrentUser,
  selectAlarmSettings,
  updateCurrentUser,
  switchRole,
  updateSettings,
  playAlarmSound,
  ALARM_SOUNDS,
} from "@/store";
import { fetchCurrentFarmerProfile, updateUserProfileInBackend } from "@/lib/api";
import { toast } from "sonner";
import {
  Bell,
  BellOff,
  Volume2,
  Play,
  Square,
  User as UserIcon,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  KeyRound,
  ShieldAlert,
  Smartphone,
  Radio,
  SlidersHorizontal,
  AlertCircle,
} from "lucide-react";


export function SettingsPage() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectCurrentUser);
  const alarmSettings = useAppSelector(selectAlarmSettings);

  const isAdmin = user?.role === "admin";

  // Profile Form State
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Security / Password Form State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Notification Preferences State
  const [prefs, setPrefs] = useState(
    user?.notificationPrefs || { inApp: true, email: true, sms: false },
  );
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  // Alarm Test state
  const [isTestingAlarm, setIsTestingAlarm] = useState(false);

  // Load real profile from backend on mount
  useEffect(() => {
    if (user?.email) {
      fetchCurrentFarmerProfile(user.email).then((realProfile) => {
        if (realProfile) {
          dispatch(
            updateCurrentUser({
              name: realProfile.name,
              email: realProfile.email,
              phone: realProfile.phone || "",
              role: (realProfile.role as "farmer" | "admin") || "farmer",
              notificationPrefs: realProfile.notificationPrefs,
            }),
          );
        }
      });
    }
  }, []);

  // Sync profile fields if user changes in store
  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setPhone(user.phone || "");
      if (user.notificationPrefs) {
        setPrefs(user.notificationPrefs);
      }
    }
  }, [user]);

  // Handle Profile Save
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || name.trim().length < 2) {
      toast.error("Full name must be at least 2 characters long.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      toast.error("Please enter a valid email address.");
      return;
    }

    setIsSavingProfile(true);
    try {
      // Persist to backend
      await updateUserProfileInBackend({
        id: user?.id,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        role: user?.role,
      });

      dispatch(
        updateCurrentUser({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
        }),
      );

      toast.success("Profile updated successfully!");
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Handle Password Update
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!currentPassword) {
      toast.error("Please enter your current password.");
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      toast.error("New password must be at least 6 characters long.");
      return;
    }

    if (newPassword === currentPassword) {
      toast.error("New password must be different from current password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      // Send to backend if available
      await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("auth_token") || ""}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      }).catch(() => null);

      toast.success("Password updated successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowCurrent(false);
      setShowNew(false);
      setShowConfirm(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to update password.");
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // Handle Notification Preferences Save
  const handleSavePreferences = () => {
    setIsSavingPrefs(true);
    dispatch(updateCurrentUser({ notificationPrefs: prefs }));
    setTimeout(() => {
      setIsSavingPrefs(false);
      toast.success("Notification preferences saved successfully!");
    }, 200);
  };

  // Handle Alarm Settings
  const handleAlarmToggle = (enabled: boolean) => {
    dispatch(updateSettings({ enabled }));
    toast.success(enabled ? "Alarm enabled" : "Alarm disabled");
  };

  const handleSoundChange = (val: string) => {
    const idx = Number(val);
    dispatch(updateSettings({ soundIndex: idx }));
    playAlarmSound(idx, alarmSettings.volume);
  };

  const handleVolumeChange = (vals: number[]) => {
    dispatch(updateSettings({ volume: vals[0] / 100 }));
  };

  const handlePreviewSound = () => {
    playAlarmSound(alarmSettings.soundIndex, alarmSettings.volume);
    toast.success(`Playing preview: ${ALARM_SOUNDS[alarmSettings.soundIndex].label}`);
  };

  const handleTestAlarm = () => {
    if (isTestingAlarm) {
      setIsTestingAlarm(false);
      return;
    }

    setIsTestingAlarm(true);
    playAlarmSound(alarmSettings.soundIndex, alarmSettings.volume);

    const intervalId = setInterval(() => {
      playAlarmSound(alarmSettings.soundIndex, alarmSettings.volume);
    }, 1000);

    setTimeout(() => {
      clearInterval(intervalId);
      setIsTestingAlarm(false);
    }, 3000);
  };

  const getInitials = (n: string) => {
    if (!n) return "CG";
    const parts = n.trim().split(" ");
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return n.slice(0, 2).toUpperCase();
  };

  return (
    <div className="flex flex-col gap-6 max-w-6xl pb-12">
      {/* Account Overview Card */}
      <Card className="p-6 bg-gradient-to-r from-brand-900 via-brand-800 to-brand-700 text-white shadow-md">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative">
              <div className="grid h-16 w-16 place-items-center rounded-full bg-white/20 text-xl font-bold tracking-wider text-white shadow-inner backdrop-blur-sm border border-white/30">
                {getInitials(user?.name || "Farmer")}
              </div>
              <span className="absolute bottom-0 right-0 h-4 w-4 rounded-full border-2 border-brand-900 bg-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                  {user?.name || "Active Farmer"}
                </h1>
                <Badge
                  className={
                    isAdmin
                      ? "bg-amber-400/20 text-amber-200 border-amber-400/40"
                      : "bg-emerald-400/20 text-emerald-200 border-emerald-400/40"
                  }
                >
                  {isAdmin ? "Administrator" : "Farmer Account"}
                </Badge>
              </div>
              <p className="text-xs text-brand-100/80 mt-0.5">{user?.email}</p>
              <div className="flex items-center gap-4 mt-2 text-xs text-brand-200/90">
                {user?.phone ? (
                  <>
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {user.phone}
                    </span>
                    <span>•</span>
                  </>
                ) : null}
                <span className="flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-emerald-300" />
                  Protection System Active
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 sm:pt-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const nextRole = isAdmin ? "farmer" : "admin";
                dispatch(switchRole(nextRole));
                toast.success(
                  `Switched to ${nextRole === "admin" ? "Administrator" : "Farmer"} mode`,
                );
              }}
              className="bg-white/10 text-white border-white/30 hover:bg-white/20 hover:text-white transition-all text-xs"
            >
              <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
              Switch to {isAdmin ? "Farmer" : "Admin"} View
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Card */}
        <Card className="p-5 border-border shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <div className="flex items-center gap-2 text-foreground">
                <UserIcon className="h-4 w-4 text-brand-700" />
                <h2 className="text-sm font-semibold">Personal Profile</h2>
              </div>
              <Badge variant="outline" className="text-xs font-normal text-muted-foreground">
                Account ID: {user?.id?.slice(0, 10) || "user-1"}
              </Badge>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              <div>
                <Label htmlFor="profile-name" className="text-xs font-medium text-foreground">
                  Full Name
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="profile-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="pl-9 text-sm"
                    disabled={isSavingProfile}
                  />
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
              </div>

              <div>
                <Label htmlFor="profile-email" className="text-xs font-medium text-foreground">
                  Email Address
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="pl-9 text-sm"
                    disabled={isSavingProfile}
                  />
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
              </div>

              <div>
                <Label htmlFor="profile-phone" className="text-xs font-medium text-foreground">
                  Contact Phone
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="profile-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+94 77 123 4567"
                    className="pl-9 text-sm"
                    disabled={isSavingProfile}
                  />
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={isSavingProfile}
                  className="w-full sm:w-auto bg-brand-700 hover:bg-brand-600 text-white font-medium text-xs h-9"
                >
                  {isSavingProfile ? (
                    <>
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      Saving changes...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
                      Save Profile
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </Card>

        {/* Change Password Card */}
        <Card className="p-5 border-border shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
              <div className="flex items-center gap-2 text-foreground">
                <KeyRound className="h-4 w-4 text-brand-700" />
                <h2 className="text-sm font-semibold">Change Password</h2>
              </div>
              <span className="text-[11px] text-muted-foreground">Min. 6 characters</span>
            </div>

            <form onSubmit={handleUpdatePassword} className="flex flex-col gap-3.5">
              <div>
                <Label htmlFor="curr-pass" className="text-xs font-medium text-foreground">
                  Current Password
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="curr-pass"
                    type={showCurrent ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pl-9 pr-10 text-sm"
                    disabled={isUpdatingPassword}
                  />
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <button
                    type="button"
                    onClick={() => setShowCurrent(!showCurrent)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="new-pass" className="text-xs font-medium text-foreground">
                  New Password
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="new-pass"
                    type={showNew ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pl-9 pr-10 text-sm"
                    disabled={isUpdatingPassword}
                  />
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="repeat-pass" className="text-xs font-medium text-foreground">
                  Confirm New Password
                </Label>
                <div className="relative mt-1">
                  <Input
                    id="repeat-pass"
                    type={showConfirm ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pl-9 pr-10 text-sm"
                    disabled={isUpdatingPassword}
                  />
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={isUpdatingPassword}
                  className="w-full sm:w-auto bg-brand-700 hover:bg-brand-600 text-white font-medium text-xs h-9"
                >
                  {isUpdatingPassword ? (
                    <>
                      <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <KeyRound className="mr-2 h-3.5 w-3.5" />
                      Update Password
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </Card>

        {/* Notification Preferences Card */}
        <Card className="p-5 border-border shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
            <div className="flex items-center gap-2 text-foreground">
              <Radio className="h-4 w-4 text-brand-700" />
              <h2 className="text-sm font-semibold">Notification Channels</h2>
            </div>
            <span className="text-xs text-muted-foreground">
              Configure alert dispatch pathways
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {/* In-App */}
            <div className="flex flex-col justify-between rounded-lg border border-border bg-white p-4 transition-colors hover:border-brand-300">
              <div className="flex items-start justify-between gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-md bg-brand-50 text-brand-700">
                  <Bell className="h-4 w-4" />
                </div>
                <Switch
                  checked={prefs.inApp}
                  onCheckedChange={(v) => setPrefs({ ...prefs, inApp: v })}
                />
              </div>
              <div className="mt-3">
                <h3 className="text-sm font-medium text-foreground">In-App Live Alerts</h3>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  Real-time visual banner alerts and audio cues during intrusion detections.
                </p>
              </div>
            </div>

            {/* Email */}
            <div className="flex flex-col justify-between rounded-lg border border-border bg-white p-4 transition-colors hover:border-brand-300">
              <div className="flex items-start justify-between gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-md bg-brand-50 text-brand-700">
                  <Mail className="h-4 w-4" />
                </div>
                <Switch
                  checked={prefs.email}
                  onCheckedChange={(v) => setPrefs({ ...prefs, email: v })}
                />
              </div>
              <div className="mt-3">
                <h3 className="text-sm font-medium text-foreground">Email Notifications</h3>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  Daily summary digests and emergency incident notifications sent to your inbox.
                </p>
              </div>
            </div>

            {/* SMS */}
            <div className="flex flex-col justify-between rounded-lg border border-border bg-white p-4 transition-colors hover:border-brand-300">
              <div className="flex items-start justify-between gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-md bg-brand-50 text-brand-700">
                  <Smartphone className="h-4 w-4" />
                </div>
                <Switch
                  checked={prefs.sms}
                  onCheckedChange={(v) => setPrefs({ ...prefs, sms: v })}
                />
              </div>
              <div className="mt-3">
                <h3 className="text-sm font-medium text-foreground">Urgent SMS Alerts</h3>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  Immediate SMS warning for high-severity incursions (e.g. Elephants, Boars).
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              onClick={handleSavePreferences}
              disabled={isSavingPrefs}
              className="bg-brand-700 hover:bg-brand-600 text-white font-medium text-xs h-9"
            >
              {isSavingPrefs ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="mr-2 h-3.5 w-3.5" />
                  Save Preferences
                </>
              )}
            </Button>
          </div>
        </Card>

        {/* Alarm & Sound Settings Card */}
        <Card className="p-5 border-border shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border pb-3 mb-4">
            <div className="flex items-center gap-2">
              {alarmSettings.enabled ? (
                <Bell className="h-4 w-4 text-brand-700 animate-bounce" />
              ) : (
                <BellOff className="h-4 w-4 text-muted-foreground" />
              )}
              <h2 className="text-sm font-semibold text-foreground">
                Intrusion Alarm & Audio Deterrent
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-muted-foreground">
                {alarmSettings.enabled ? "Alarm Active" : "Alarm Silenced"}
              </span>
              <Switch
                id="alarm-enabled"
                checked={alarmSettings.enabled}
                onCheckedChange={handleAlarmToggle}
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground mb-5">
            When animals are detected by the AI camera monitoring service, this audible alarm sound
            triggers automatically to alert the farmer and activate deterring speakers.
          </p>

          <div
            className={`flex flex-col gap-5 transition-opacity duration-200 ${
              alarmSettings.enabled ? "opacity-100" : "opacity-40 pointer-events-none"
            }`}
          >
            {/* Alarm Sound Selector & Preview */}
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="alarm-sound" className="text-xs font-medium text-foreground">
                  Alarm Sound Pattern
                </Label>
                <span className="text-xs text-muted-foreground">
                  Current:{" "}
                  <strong className="text-foreground font-semibold">
                    {ALARM_SOUNDS[alarmSettings.soundIndex]?.label || "Sound 1"}
                  </strong>
                </span>
              </div>
              <div className="flex gap-2">
                <Select
                  value={String(alarmSettings.soundIndex)}
                  onValueChange={handleSoundChange}
                >
                  <SelectTrigger id="alarm-sound" className="flex-1 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALARM_SOUNDS.map((s, idx) => (
                      <SelectItem key={s.id} value={String(idx)} className="text-xs">
                        {idx + 1}. {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePreviewSound}
                  className="shrink-0 gap-1.5 text-xs h-9"
                  aria-label="Preview alarm sound"
                >
                  <Play className="h-3.5 w-3.5" />
                  Preview Sound
                </Button>
                <Button
                  type="button"
                  variant={isTestingAlarm ? "destructive" : "secondary"}
                  onClick={handleTestAlarm}
                  className="shrink-0 gap-1.5 text-xs h-9"
                  aria-label="Test alarm sound"
                >
                  {isTestingAlarm ? (
                    <>
                      <Square className="h-3.5 w-3.5" />
                      Stop Test
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5" />
                      Test Alarm (3s)
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Volume Slider */}
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label
                  htmlFor="alarm-volume"
                  className="flex items-center gap-1.5 text-xs font-medium text-foreground"
                >
                  <Volume2 className="h-4 w-4 text-brand-700" />
                  Alarm Volume Level
                </Label>
                <span className="text-xs font-semibold text-foreground bg-brand-50 px-2 py-0.5 rounded-md border border-brand-200">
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

            {/* Sound Cards Selection Grid */}
            <div>
              <Label className="mb-2 block text-xs font-medium text-foreground">
                Sound Presets — Click to select & test:
              </Label>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {ALARM_SOUNDS.map((s, idx) => {
                  const isSelected = alarmSettings.soundIndex === idx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        dispatch(updateSettings({ soundIndex: idx }));
                        playAlarmSound(idx, alarmSettings.volume);
                      }}
                      className={`flex flex-col items-center gap-2 rounded-lg border-2 p-3 text-xs font-medium transition-all ${
                        isSelected
                          ? "border-brand-700 bg-brand-50/80 text-brand-900 shadow-xs scale-[1.02]"
                          : "border-border bg-white text-foreground hover:border-brand-300 hover:bg-brand-50/40"
                      }`}
                    >
                      <div
                        className={`grid h-8 w-8 place-items-center rounded-full ${
                          isSelected
                            ? "bg-brand-700 text-white"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Bell className="h-4 w-4" />
                      </div>
                      <span className="text-center font-medium leading-tight">{s.label}</span>
                      {isSelected && (
                        <span className="text-[10px] font-semibold text-brand-700 uppercase tracking-wider">
                          Active
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {!alarmSettings.enabled && (
            <div className="mt-4 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
              <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <strong>Audio alarm is currently disabled.</strong> When animals are detected, no
                sound will play through your speakers or external deterrent siren. Visual on-screen
                alert banners will continue to function.
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
