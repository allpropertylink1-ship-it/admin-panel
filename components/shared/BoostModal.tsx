"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { absUpload } from "@/lib/img"
import { money } from "@/lib/format"
import type { PropertiesResponse, Property } from "@/app/(dashboard)/properties/types"
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Loader2,
  Search,
  TrendingUp,
  X,
} from "@/components/ui/icons"
import { SPECIAL_AD_CATEGORIES } from "@/lib/ads-constants"

interface BoostConfig {
  configured: boolean
  message?: string
  limits: { maxDailyBudgetCents: number; maxActiveDailyCents: number }
  currency: string | null
  error?: string
}

export interface BoostTarget {
  id: string
  title: string
}

interface BoostModalProps {
  currency: string
  onClose: () => void
  onQueued: (message: string, meta?: { href?: string; label?: string }) => void
  /** If provided, boost these existing Meta posts instead of a listing */
  postTargets?: BoostTarget[]
  /** If provided, pre-select this property */
  initialProperty?: Property | null
}

export function BoostModal({
  currency,
  onClose,
  onQueued,
  postTargets,
  initialProperty,
}: BoostModalProps) {
  const postMode = Array.isArray(postTargets)
  const [query, setQuery] = useState("")
  const [properties, setProperties] = useState<Property[]>([])
  const [propsLoading, setPropsLoading] = useState(false)
  const [propsError, setPropsError] = useState("")
  const [selected, setSelected] = useState<Property | null>(initialProperty || null)
  const [targets, setTargets] = useState<BoostTarget[]>(postTargets || [])
  const [dailyBudget, setDailyBudget] = useState("5")
  const [durationDays, setDurationDays] = useState("7")
  const [specialCategory, setSpecialCategory] = useState("NONE")
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState("")
  const [boostConfig, setBoostConfig] = useState<BoostConfig | null>(null)
  const reqRef = useRef(0)

  const loadProperties = useCallback(async (search: string) => {
    const reqId = ++reqRef.current
    setPropsLoading(true)
    setPropsError("")
    try {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      params.set("page", "1")
      params.set("limit", "12")
      const { data, error } = await api.get<PropertiesResponse>(`/api/admin/properties?${params.toString()}`)
      if (reqId !== reqRef.current) return
      if (error || !data) throw new Error(error || "Could not load properties")
      setProperties(data.properties || [])
    } catch (e: unknown) {
      if (reqId !== reqRef.current) return
      setPropsError(e instanceof Error ? e.message : "Could not load properties")
    } finally {
      if (reqId === reqRef.current) setPropsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (postMode) return
    const t = setTimeout(() => { void loadProperties(query.trim()) }, 300)
    return () => clearTimeout(t)
  }, [query, loadProperties, postMode])

  useEffect(() => {
    ;(async () => {
      const { data: cfg } = await api.getFresh<BoostConfig>("/api/admin/ads/boost-config")
      if (cfg) setBoostConfig(cfg)
    })()
  }, [])

  const cur = boostConfig?.currency || currency
  const configBlocked = Boolean(boostConfig && (!boostConfig.configured || boostConfig.error))
  const configProblem = boostConfig
    ? !boostConfig.configured
      ? boostConfig.message || "Meta ads are not configured on the server."
      : boostConfig.error || ""
    : ""
  const count = postMode ? targets.length : selected ? 1 : 0

  function removeTarget(id: string) {
    setTargets((prev) => prev.filter((t) => t.id !== id))
  }

  async function submit() {
    if (postMode && targets.length === 0) {
      setFormError("Select at least one post to boost.")
      return
    }
    if (!postMode && !selected) {
      setFormError("Select a listing to boost.")
      return
    }
    const budget = Number(dailyBudget)
    const days = Number(durationDays)
    if (!Number.isFinite(budget) || budget < 1) {
      setFormError("Daily budget must be at least 1.00.")
      return
    }
    if (!Number.isFinite(days) || days < 1 || days > 90) {
      setFormError("Duration must be between 1 and 90 days.")
      return
    }
    if (configBlocked) {
      setFormError(configProblem || "Boosting is not available right now.")
      return
    }
    const budgetCents = Math.round(budget * 100)
    const boostCount = postMode ? targets.length : 1
    if (boostConfig?.limits) {
      if (budgetCents > boostConfig.limits.maxDailyBudgetCents) {
        setFormError(
          `Daily budget is above the cap of ${money(boostConfig.limits.maxDailyBudgetCents / 100, cur)}/day per boost.`
        )
        return
      }
      if (budgetCents * boostCount > boostConfig.limits.maxActiveDailyCents) {
        setFormError(
          `Total daily budget ${money((budgetCents * boostCount) / 100, cur)} is above the cap of ${money(boostConfig.limits.maxActiveDailyCents / 100, cur)}/day. Lower the budget or pick fewer posts.`
        )
        return
      }
    }
    setSubmitting(true)
    setFormError("")
    try {
      const body: Record<string, unknown> = {
        dailyBudget: budgetCents,
        durationDays: Math.round(days),
        specialAdCategory: specialCategory,
      }
      if (postMode) {
        body.metaPostIds = targets.map((t) => t.id)
      } else {
        body.propertyId = selected!.id
      }
      const { data, error } = await api.post<{ queued?: boolean; message?: string; count?: number }>(
        "/api/admin/ads/boost",
        body
      )
      if (error || !data) throw new Error(error || "Boost failed")
      const fallback = postMode
        ? `${targets.length} boost request${targets.length === 1 ? "" : "s"} queued.`
        : `Boost for "${selected?.title || "post"}" queued.`
      onQueued(data.message || fallback, postMode ? { href: "/ads", label: "Open Ads Manager" } : undefined)
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Boost failed")
    } finally {
      setSubmitting(false)
    }
  }

  const title = postMode
    ? targets.length === 1
      ? "Boost this post"
      : `Boost ${targets.length || ""} posts`.replace("  ", " ")
    : "Boost a listing"
  const description = postMode
    ? targets.length > 1
      ? "Creates and starts one Meta traffic campaign for each post."
      : "Creates and starts a Meta traffic campaign for this existing post."
    : "Creates and starts a Meta traffic campaign for the listing."

  const budgetNum = Number(dailyBudget) || 0
  const daysNum = Number(durationDays) || 0
  const totalDaily = budgetNum * Math.max(count, 1)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            <p className="mt-0.5 text-xs text-muted">{description}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-gray-100 hover:text-foreground" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {postMode ? (
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Posts to boost ({targets.length})
              </label>
              {targets.length === 0 ? (
                <p className="rounded-xl border border-border px-3 py-3 text-sm text-muted">
                  No posts selected. Close this dialog and select live Facebook or Instagram posts.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto rounded-xl border border-border">
                  {targets.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center gap-2.5 border-b border-border px-3 py-2.5 last:border-b-0"
                    >
                      <TrendingUp size={14} className="shrink-0 text-primary" />
                      <p className="min-w-0 flex-1 truncate text-sm font-medium text-foreground" title={t.title}>
                        {t.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeTarget(t.id)}
                        className="shrink-0 rounded-lg p-1 text-muted hover:bg-gray-100 hover:text-foreground"
                        aria-label={`Remove ${t.title}`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Listing</label>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by title, description or address…"
                  className="w-full rounded-xl border border-border bg-background py-2.5 pl-9 pr-3 text-sm text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                />
              </div>
              <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-border">
                {propsLoading ? (
                  <div className="flex items-center gap-2 px-3 py-4 text-sm text-muted">
                    <Loader2 size={15} className="animate-spin" /> Loading listings…
                  </div>
                ) : propsError ? (
                  <p className="px-3 py-4 text-sm text-red-600">{propsError}</p>
                ) : properties.length === 0 ? (
                  <p className="px-3 py-4 text-sm text-muted">No listings found.</p>
                ) : (
                  properties.map((p) => {
                    const active = selected?.id === p.id
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelected(p)}
                        className={cn(
                          "flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left last:border-b-0 transition-colors",
                          active ? "bg-primary/5" : "hover:bg-gray-50"
                        )}
                      >
                        {p.coverImage ? (
                          <img src={absUpload(p.coverImage)} alt={p.title} className="h-10 w-12 shrink-0 rounded-md object-cover bg-muted/10" />
                        ) : (
                          <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-md bg-muted/10 text-muted">
                            <BarChart3 size={15} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{p.title}</p>
                          <p className="truncate text-xs text-muted">{p.city} · {p.isPublished ? "Published" : "Not published"}</p>
                        </div>
                        {active && <CheckCircle2 size={16} className="shrink-0 text-primary" />}
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="boost-budget" className="block text-xs font-medium text-muted mb-1">
                Daily budget per post ({cur})
              </label>
              <input
                id="boost-budget"
                type="number"
                min={1}
                step="0.5"
                value={dailyBudget}
                onChange={(e) => setDailyBudget(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
            </div>
            <div>
              <label htmlFor="boost-days" className="block text-xs font-medium text-muted mb-1">Duration (days)</label>
              <input
                id="boost-days"
                type="number"
                min={1}
                max={90}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
            </div>
            <div>
              <label htmlFor="boost-category" className="block text-xs font-medium text-muted mb-1">Special ad category</label>
              <select
                id="boost-category"
                value={specialCategory}
                onChange={(e) => setSpecialCategory(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              >
                {SPECIAL_AD_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          {boostConfig && !boostConfig.configured && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {boostConfig.message || "Meta ads are not configured on the server."}
            </p>
          )}
          {boostConfig?.error && (
            <p className="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle size={13} className="mt-0.5 shrink-0" />
              <span className="break-words">Boosting is not available: {boostConfig.error}</span>
            </p>
          )}
          {boostConfig?.limits && (
            <p className="text-xs text-muted">
              Cap: up to {money(boostConfig.limits.maxDailyBudgetCents / 100, cur)}/day per boost,
              and {money(boostConfig.limits.maxActiveDailyCents / 100, cur)}/day in total.
            </p>
          )}

          {count > 0 && (
            <p className="rounded-xl bg-primary/5 px-3 py-2.5 text-xs text-foreground">
              {postMode && count > 1 ? (
                <>
                  Will boost <strong>{count} posts</strong> at <strong>{money(budgetNum, cur)}/day each</strong> ={" "}
                  <strong>{money(totalDaily, cur)}/day total</strong> for{" "}
                  <strong>{durationDays || "0"} day{daysNum === 1 ? "" : "s"}</strong> ({money(totalDaily * daysNum, cur)} in total).
                  Each ad starts immediately and targets Facebook and Instagram users in Kenya.
                </>
              ) : (
                <>
                  Will boost <strong>{postMode ? targets[0]?.title : selected?.title}</strong> at{" "}
                  <strong>{money(budgetNum, cur)}/day</strong> for{" "}
                  <strong>{durationDays || "0"} day{daysNum === 1 ? "" : "s"}</strong>. The ad starts immediately and
                  targets Facebook and Instagram users in Kenya.
                </>
              )}
            </p>
          )}

          {formError && (
            <p className="flex items-center gap-1.5 text-xs text-red-600">
              <AlertCircle size={13} /> {formError}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-border px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => { void submit() }}
            disabled={submitting || count === 0 || configBlocked}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <Loader2 size={14} className="animate-spin" />}
            {submitting ? "Starting…" : count > 1 ? `Start ${count} boosts` : "Start boost"}
          </button>
        </div>
      </div>
    </div>
  )
}
