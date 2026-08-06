import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authActions } from "@/lib/auth-store";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — CropGuard" },
      { name: "description", content: "Sign in to the Smart Crop Protection dashboard." },
      { property: "og:title", content: "Sign in — CropGuard" },
      { property: "og:description", content: "Sign in to CropGuard." },
    ],
  }),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("ravi@farm.io");
  const [pw, setPw] = useState("demo1234");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    authActions.login(email);
    const isAdmin = email.toLowerCase().includes("admin");
    navigate({ to: isAdmin ? "/admin/users" : "/dashboard" });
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
        <form onSubmit={submit} className="w-full max-w-sm">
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
              <Label htmlFor="em">Email</Label>
              <Input
                id="em"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1"
                required
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="pw">Password</Label>
                <a className="text-xs text-brand-500 hover:underline" href="#">
                  Forgot password?
                </a>
              </div>
              <Input
                id="pw"
                type="password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                className="mt-1"
                required
              />
            </div>
            <Button type="submit" className="min-h-11 bg-brand-700 hover:bg-brand-500">
              Sign in
            </Button>
          </div>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            New here?{" "}
            <Link to="/register" className="font-medium text-brand-500 hover:underline">
              Create an account
            </Link>
          </p>
          <div className="mt-6 rounded-md border border-brand-200 bg-brand-50 p-3 text-xs text-brand-900">
            <p className="font-semibold">Demo logins</p>
            <p>Farmer: ravi@farm.io · Admin: admin@farm.io (any password)</p>
          </div>
        </form>
      </div>
    </div>
  );
}
