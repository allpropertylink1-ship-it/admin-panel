"use client"

import { useState } from "react"
import { ArrowLeft, Mail, CheckCircle } from "@/components/ui/icons"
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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError("")

    const { error: apiError } = await api.post("/api/auth/admin-forgot-password", { email })
    if (apiError) {
      setError(apiError)
      setLoading(false)
      return
    }

    setSent(true)
    setLoading(false)
  }

  return (
    <AuthShell>
      {sent ? (
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/10">
            <CheckCircle size={28} className="text-accent" />
          </div>
          <h1 className="text-lg font-semibold text-text">Check your email</h1>
          <p className="mt-2 text-sm text-muted">
            If an admin account exists with <strong className="text-text">{email}</strong>, we&apos;ve sent a password reset link.
          </p>
          <a
            href="/login"
            className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-dark"
          >
            <ArrowLeft size={14} /> Back to sign in
          </a>
        </div>
      ) : (
        <>
          <h1 className={authHeadingClass}>Reset password</h1>
          <p className={authSubClass}>
            Enter your admin email and we&apos;ll send you a reset link.
          </p>

          {error && <div className={authErrorClass}>{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className={authLabelClass}>
                Email address
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  required
                  autoFocus
                  className={`${authInputClass} pl-10`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !email}
              className={authButtonClass}
            >
              {loading ? "Sending..." : "Send reset link"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <a
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm text-primary hover:text-primary-dark"
            >
              <ArrowLeft size={14} /> Back to sign in
            </a>
          </div>
        </>
      )}
    </AuthShell>
  )
}
