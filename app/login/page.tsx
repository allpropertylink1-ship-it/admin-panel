"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { useAuth } from "@/lib/auth-context";
import { Eye, EyeOff } from "@/components/ui/icons";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const form = e.currentTarget as HTMLFormElement;
    const rememberMe = form.rememberMe?.checked ?? true;
    const { error: loginError } = await login(email, password, rememberMe);
    if (loginError) {
      setError(loginError);
      setLoading(false);
      return;
    }

    router.replace("/");
  }

  return (
    <div className="flex min-h-[100dvh] items-center justify-center relative bg-background p-4">
      {/* Hero-style background echoing main site hero carousel */}
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: `linear-gradient(rgba(10, 21, 25, 0.6), rgba(10, 21, 25, 0.6)), url("https://www.allpropertylink.co.ke/uploads/properties/85827d5f-bc14-4af2-a810-e76835ebd9a8-IMG-20261104-WA0011.jpg")`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />
      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-16 items-center justify-center rounded-2xl bg-white px-5 shadow-lg shadow-black/20">
            <Image
              src="/logos/logo.png"
              alt="All Property Link"
              width={756}
              height={319}
              className="h-9 w-auto"
            />
          </div>
          <h1 className="text-2xl font-bold text-text">Admin Panel</h1>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-8 shadow-sm shadow-black/10">
          <h2 className="mb-6 text-lg font-semibold text-text">Sign in</h2>

          {error && (
            <div className="mb-4 rounded-lg bg-error/10 px-4 py-3 text-sm text-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-text">
                Email address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                autoFocus
                className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-text">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  className="w-full rounded-lg border border-line bg-surface px-4 py-3 pr-10 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-primary hover:text-primary-dark"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="rememberMe"
                name="rememberMe"
                type="checkbox"
                defaultChecked={true}
                className="rounded border-line text-primary focus:ring-primary/20"
              />
              <label htmlFor="rememberMe" className="text-sm text-text">
                Remember me
              </label>
            </div>

            <div className="mt-1 text-right">
              <a href="/login/forgot-password" className="text-xs text-primary hover:text-primary-dark transition-colors">
                Forgot password?
              </a>
            </div>

            <button
              type="submit"
              disabled={loading || !email || !password}
              className="touch-target w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <a
              href="https://allpropertylink.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-primary hover:text-primary-dark transition-colors"
            >
              &larr; Back to main site
            </a>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          Admin access only. Unauthorized access is prohibited.
        </p>
      </div>
    </div>
  );
}
