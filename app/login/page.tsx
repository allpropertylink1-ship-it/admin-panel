"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Eye, EyeOff } from "@/components/ui/icons";

const HERO_IMAGE_MOBILE =
  "https://www.allpropertylink.co.ke/hero/mobile/verified-agents.jpg";
const HERO_IMAGE_DESKTOP =
  "https://www.allpropertylink.co.ke/hero/desktop/verified-agents.jpg";
const HERO_OVERLAY =
  "linear-gradient(rgba(10, 21, 25, 0.8), rgba(10, 21, 25, 0.65))";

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
    <div className="relative flex min-h-[100dvh] items-center justify-center bg-primary p-4">
      {/* Hero images from the main site, matching the homepage hero carousel */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center md:hidden"
        style={{ backgroundImage: `${HERO_OVERLAY}, url("${HERO_IMAGE_MOBILE}")` }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 hidden bg-cover bg-center md:block"
        style={{ backgroundImage: `${HERO_OVERLAY}, url("${HERO_IMAGE_DESKTOP}")` }}
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-2xl shadow-black/30 sm:p-8">
          <div className="mb-6 flex items-center justify-center gap-2">
            <img
              src="/logos/logo-mark.png"
              alt=""
              className="h-9 w-auto"
            />
            <img
              src="/logos/worded.png"
              alt="All Property Link"
              className="h-7 w-auto"
            />
          </div>

          <h1 className="mb-6 text-xl font-semibold text-text">Sign in</h1>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg bg-error/20 px-4 py-3 text-sm text-error"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-text"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                autoComplete="email"
                required
                autoFocus
                className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-base text-text placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-text"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-lg border border-line bg-surface px-4 py-3 pr-11 text-base text-text placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-primary hover:text-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="rememberMe"
                className="flex cursor-pointer items-center gap-2 text-sm text-text"
              >
                <input
                  id="rememberMe"
                  name="rememberMe"
                  type="checkbox"
                  defaultChecked={true}
                  className="h-4 w-4 rounded border-line accent-primary focus:ring-primary/40"
                />
                Remember me
              </label>
              <a
                href="/login/forgot-password"
                className="text-sm font-medium text-primary hover:text-primary-dark"
              >
                Forgot password?
              </a>
            </div>

            <button
              type="submit"
              disabled={loading || !email || !password}
              className="touch-target w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="mt-6 border-t border-line pt-4 text-center">
            <a
              href="https://www.allpropertylink.co.ke"
              className="text-sm text-primary hover:text-primary-dark"
            >
              Back to main site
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
