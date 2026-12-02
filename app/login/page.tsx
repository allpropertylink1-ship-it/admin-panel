"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Eye, EyeOff } from "@/components/ui/icons";
import {
  AuthShell,
  authButtonClass,
  authErrorClass,
  authInputClass,
  authLabelClass,
} from "@/components/auth/AuthShell";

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
    <AuthShell>
      <h1 className="mb-6 text-xl font-semibold text-text">Sign in</h1>

      {error && (
        <div role="alert" className={authErrorClass}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className={authLabelClass}>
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
            className={authInputClass}
          />
        </div>

        <div>
          <label htmlFor="password" className={authLabelClass}>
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
              className={`${authInputClass} pr-11`}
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
          className={authButtonClass}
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
    </AuthShell>
  );
}
