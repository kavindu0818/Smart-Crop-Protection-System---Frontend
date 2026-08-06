import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Sprout } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authActions } from "@/lib/auth-store";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create account — CropGuard" },
      { name: "description", content: "Register a new CropGuard farmer account." },
      { property: "og:title", content: "Create account — CropGuard" },
      { property: "og:description", content: "Register a new CropGuard account." },
    ],
  }),
  component: Register,
});

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    authActions.login("kavindu@gmail.com");
    navigate({ to: "/dashboard" });
  };

  return (
    <div className="grid min-h-screen place-items-center bg-brand-50 p-6">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-lg border border-border bg-white p-6 shadow-sm"
      >
        <div className="flex items-center gap-2 text-brand-900">
          <Sprout className="h-6 w-6" />
          <span className="font-semibold">CropGuard</span>
        </div>
        <h1 className="mt-4 text-2xl font-bold">Create your account</h1>
        <p className="text-sm text-muted-foreground">Start monitoring your farm in minutes.</p>

        <div className="mt-6 flex flex-col gap-3">
          {(["name", "email", "phone", "password"] as const).map((f) => (
            <div key={f}>
              <Label htmlFor={f} className="capitalize">
                {f}
              </Label>
              <Input
                id={f}
                type={f === "password" ? "password" : f === "email" ? "email" : "text"}
                value={form[f]}
                onChange={(e) => setForm({ ...form, [f]: e.target.value })}
                className="mt-1"
                required
              />
            </div>
          ))}
          <Button type="submit" className="mt-2 min-h-11 bg-brand-700 hover:bg-brand-500">
            Create account
          </Button>
        </div>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-brand-500 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
