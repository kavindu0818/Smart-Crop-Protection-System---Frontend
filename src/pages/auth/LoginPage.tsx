import { useState, useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Sprout, Loader2, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppDispatch, useAppSelector, login, selectIsAuthenticated } from "@/store";
import { fetchCurrentFarmerProfile } from "@/lib/api";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate({ to: "/dashboard" });
    }
  }, [isAuthenticated, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        let errMessage = "Invalid email or password";
        try {
          const errJson = await response.json();
          if (errJson.message) errMessage = errJson.message;
        } catch (_) {}
        throw new Error(errMessage);
      }

      const resData = await response.json().catch(() => ({}));
      if (resData.token) {
        localStorage.setItem("auth_token", resData.token);
      }

      // Fetch real farmer profile from backend
      let realUser: any = resData.user || (resData.id ? resData : null);
      if (!realUser) {
        realUser = await fetchCurrentFarmerProfile(data.email);
      }

      const role = realUser?.role || (data.email.toLowerCase().includes("admin") ? "admin" : "farmer");
      const name = realUser?.name || data.email.split("@")[0];
      const phone = realUser?.phone || "";

      dispatch(
        login({
          id: realUser?.id ? String(realUser.id) : undefined,
          email: realUser?.email || data.email,
          name,
          phone,
          role,
          notificationPrefs: realUser?.notificationPrefs,
        }),
      );

      toast.success("Successfully signed in");

      const isAdmin = role === "admin";
      navigate({ to: isAdmin ? "/admin/users" : "/dashboard" });
    } catch (error: any) {
      toast.error(error.message || "Failed to sign in");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-brand-50 md:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-900 md:block">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 opacity-95" />
        <div className="relative z-10 flex h-full flex-col justify-between p-10 text-white">
          <div className="flex items-center gap-2">
            <div className="grid h-10 w-10 place-items-center rounded-md bg-white/10">
              <Sprout className="h-5 w-5" />
            </div>
            <span className="font-semibold">CropGuard</span>
          </div>
          <div>
            <h1 className="text-3xl font-bold leading-tight">
              AI-powered protection for every acre.
            </h1>
            <p className="mt-3 max-w-md text-sm text-white/80">
              Detect intrusions from elephants, wild boars, and more — in real time, across every
              corner of your farm.
            </p>
          </div>
          <div className="text-xs text-white/60">© 2026 CropGuard Systems</div>
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-sm">
          <div className="mb-6 md:hidden">
            <div className="flex items-center gap-2 text-brand-900">
              <Sprout className="h-6 w-6" />
              <span className="font-semibold">CropGuard</span>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-foreground">Welcome back</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign in to continue to your dashboard.
          </p>

          <div className="mt-6 flex flex-col gap-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                {...register("email")}
                className={`mt-1 ${errors.email ? "border-red-500" : ""}`}
                disabled={isLoading}
              />
              {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <a className="text-xs text-brand-500 hover:underline" href="#">
                  Forgot password?
                </a>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  {...register("password")}
                  className={`mt-1 pr-10 ${errors.password ? "border-red-500" : ""}`}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 mt-0.5"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
            </div>
            <Button type="submit" disabled={isLoading} className="min-h-11 bg-brand-700 hover:bg-brand-500">
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {isLoading ? "Signing in..." : "Sign in"}
            </Button>
          </div>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            New here?{" "}
            <Link to="/register" className="font-medium text-brand-500 hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
