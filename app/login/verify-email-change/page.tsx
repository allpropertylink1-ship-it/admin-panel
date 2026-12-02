"use client"

import { useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import { Eye, EyeOff, CheckCircle, Loader2, AlertCircle } from "@/components/ui/icons"
import { api } from "@/lib/api-client"
import {
  AuthShell,
  authButtonClass,
  authErrorClass,
  authHeadingClass,
  authInputClass,
  authLabelClass,
  authSubClass,
} from "@/components/auth/AuthShell"

function VerifyEmailForm() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token") || ""

  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError("")

    if (password.length < 8) {
      setError("Password must be at least 8 characters")
      setLoading(false)
      return
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match")
      setLoading(false)
      return
    }

    const { error: apiError } = await api.post("/api/auth/agent-verify-email-change", { token, password })
    if (apiError) {
      setError(apiError)
      setLoading(false)
      return
    }

    setDone(true)
    setLoading(false)
  }

  if (!token) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-error/10">
          <AlertCircle size={28} className="text-error" />
        </div>
        <p className="text-sm text-muted">Invalid verification link. No token provided.</p>
        <a href="/login" className="mt-4 inline-block text-sm font-medium text-primary hover:text-primary-dark">
          Back to sign in
        </a>
      </div>
    )
  }

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/10">
          <CheckCircle size={28} className="text-accent" />
        </div>
        <h1 className="text-lg font-semibold text-text">Email verified &amp; password set</h1>
        <p className="mt-2 text-sm text-muted">
          Your email has been verified and your new password is active. You can now sign in with your new email and password.
        </p>
        <a
          href="/login"
          className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          Sign in
        </a>
      </div>
    )
  }

  return (
    <>
      <h1 className={authHeadingClass}>Verify email &amp; set password</h1>
      <p className={authSubClass}>
        An administrator requested to change the email on your APL Representative account. Verify the change and set a new password below.
      </p>

      {error && <div className={authErrorClass}>{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="password" className={authLabelClass}>
            New password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 characters"
              required
              minLength={8}
              autoFocus
              autoComplete="new-password"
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

        <div>
          <label htmlFor="confirmPassword" className={authLabelClass}>
            Confirm password
          </label>
          <input
            id="confirmPassword"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            required
            minLength={8}
            autoComplete="new-password"
            className={authInputClass}
          />
        </div>

        <button
          type="submit"
          disabled={loading || !password || !confirmPassword}
          className={authButtonClass}
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 size={16} className="animate-spin" /> Verifying...
            </span>
          ) : (
            "Verify & set password"
          )}
        </button>
      </form>
    </>
  )
}

export default function VerifyEmailChangePage() {
  return (
    <AuthShell>
      <Suspense fallback={<div className="py-4 text-center text-sm text-muted">Loading...</div>}>
        <VerifyEmailForm />
      </Suspense>
    </AuthShell>
  )
}
