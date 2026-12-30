"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { absUpload } from "@/lib/img"
import type { PropertiesResponse, Property } from "../properties/types"
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  TrendingUp,
  X,
} from "@/components/ui/icons"

interface CampaignInsights {
  spend: number
  impressions: number
  clicks: number
  reach: number
  ctr: number
  cpc: number
  cpm: number
}

interface CampaignProperty {
  id: string
  slug: string
  title: string
  city: string
  coverImage: string | null
  listingPurpose: string | null
  price: number | null
  currency: string
  isPublished: boolean
  moderationStatus: string
}

interface CampaignRow {
  id: string
  name: string
  status: string
  effectiveStatus: string
  objective: string
  dailyBudget: number | null
  lifetimeBudget: number | null
  createdTime: string | null
  startTime: string | null
  stopTime: string | null
  insights: CampaignInsights
  property: CampaignProperty | null
}

interface BoostJob {
  id: string
  propertyId: string | null
  metaPostId?: string
  postPlatform?: string
  propertyTitle: string
  status: "queued" | "creating" | "done" | "failed"
  message?: string
  error?: string
  campaignId?: string
  createdAt: string
  finishedAt?: string
}

interface AdsSummary {
  spend: number
  impressions: number
  clicks: number
  reach: number
  ctr: number
  cpc: number
  cpm: number
  totalCampaigns: number
  activeCampaigns: number
}

interface AdsOverview {
  configured: boolean
  reason?: string
  missing?: string[]
  account?: { id: string; name: string; currency: string; accountStatus: number | null; amountSpent: number | null } | null
  accountError?: string
  datePreset: string
  campaigns: CampaignRow[]
  summary: AdsSummary
  jobs: BoostJob[]
  limits?: { maxDailyBudgetCents: number; maxActiveDailyCents: number }
  error?: string
}

interface DailyPoint {
  date: string
  spend: number
  impressions: number
  clicks: number
  reach: number
  ctr: number
  cpc: number
}

const DATE_PRESETS: { value: string; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last_7d", label: "Last 7 days" },
  { value: "last_14d", label: "Last 14 days" },
  { value: "last_30d", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
]

const SPECIAL_CATEGORIES = [
  { value: "NONE", label: "None" },
  { value: "HOUSING", label: "Housing" },
  { value: "EMPLOYMENT", label: "Employment" },
  { value: "CREDIT", label: "Credit" },
  { value: "SOCIAL_ISSUES_ELECTIONS_POLITICS", label: "Social issues / politics" },
]

function money(value: number, currency: string): string {
  const amount = Number.isFinite(value) ? value : 0
  const cur = (currency || "KES").toUpperCase()
  try {
    // Always show the full value, with both cents digits. No rounding away
    // small amounts and no short forms like 1.2K.
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: cur,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${cur} ${amount.toFixed(2)}`
  }
}

function compactNumber(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`
  return new Intl.NumberFormat("en-KE").format(Math.round(value))
}

function statusMeta(effective: string): { label: string; className: string } {
  const s = (effective || "").toUpperCase()
  if (s === "ACTIVE") return { label: "Active", className: "border-emerald-200 bg-emerald-50 text-emerald-700" }
  if (s.includes("PAUSED")) return { label: "Paused", className: "border-amber-200 bg-amber-50 text-amber-700" }
  if (s === "DISAPPROVED" || s.includes("REJECTED")) return { label: "Rejected", className: "border-red-200 bg-red-50 text-red-700" }
  if (s === "PENDING_REVIEW" || s === "IN_PROCESS") return { label: "In review", className: "border-blue-200 bg-blue-50 text-blue-700" }
  if (!s) return { label: "Unknown", className: "border-border bg-muted/10 text-muted" }
  const pretty = s.replace(/_/g, " ").toLowerCase()
  return { label: pretty.charAt(0).toUpperCase() + pretty.slice(1), className: "border-border bg-muted/10 text-muted" }
}

function formatDate(iso: string | null): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

export default function AdsManagerPage() {
  const [datePreset, setDatePreset] = useState("last_7d")
  const [data, setData] = useState<AdsOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [showBoost, setShowBoost] = useState(false)
  const [actionId, setActionId] = useState<string | null>(null)
  const [budgetEditId, setBudgetEditId] = useState<string | null>(null)
  const [budgetInput, setBudgetInput] = useState("")
  const [detailId, setDetailId] = useState<string | null>(null)
  const [series, setSeries] = useState<Record<string, DailyPoint[]>>({})
  const [seriesLoading, setSeriesLoading] = useState<string | null>(null)
  const [seriesError, setSeriesError] = useState("")
  const [dismissingJobId, setDismissingJobId] = useState<string | null>(null)

  const fetchOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      setError("")
      try {
        const { data: result, error: err } = await api.get<AdsOverview>(`/api/admin/ads?datePreset=${datePreset}`)
        if (err || !result) throw new Error(err || "No data")
        setData(result)
        if (result.error) setError(result.error)
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load ads.")
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [datePreset]
  )

  useEffect(() => {
    void (async () => { await fetchOverview() })()
  }, [fetchOverview])

  // While a boost request is being created by Meta, refresh until it settles.
  useEffect(() => {
    const pending = data?.jobs?.some((j) => j.status === "queued" || j.status === "creating")
    if (!pending) return
    const t = setTimeout(() => { void fetchOverview(true) }, 4000)
    return () => clearTimeout(t)
  }, [data, fetchOverview])

  const currency = data?.account?.currency || "KES"
  const adsPermissionProblem = /ads_management|ads_read|\(#200\)/i.test(error)
  const summary = data?.summary

  async function toggleStatus(c: CampaignRow) {
    const running = c.effectiveStatus === "ACTIVE"
    setActionId(c.id)
    setMessage(null)
    try {
      const { error: err } = await api.post(`/api/admin/ads/${c.id}/status`, { status: running ? "PAUSED" : "ACTIVE" })
      if (err) throw new Error(err)
      setMessage({ type: "success", text: `Campaign "${c.property?.title || c.name}" ${running ? "paused" : "resumed"}.` })
      await fetchOverview(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not update campaign." })
    } finally {
      setActionId(null)
    }
  }

  async function saveBudget(c: CampaignRow) {
    const amount = Number(budgetInput)
    if (!Number.isFinite(amount) || amount < 1) {
      setMessage({ type: "error", text: "Daily budget must be at least 1.00." })
      return
    }
    setActionId(c.id)
    setMessage(null)
    try {
      const { error: err } = await api.patch(`/api/admin/ads/${c.id}/budget`, { dailyBudget: Math.round(amount * 100) })
      if (err) throw new Error(err)
      setBudgetEditId(null)
      setMessage({ type: "success", text: `Daily budget updated to ${money(amount, currency)}.` })
      await fetchOverview(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not update budget." })
    } finally {
      setActionId(null)
    }
  }

  async function toggleDetail(c: CampaignRow) {
    if (detailId === c.id) {
      setDetailId(null)
      return
    }
    setDetailId(c.id)
    setSeriesError("")
    if (series[c.id]) return
    setSeriesLoading(c.id)
    try {
      const { data: result, error: err } = await api.get<{ series: DailyPoint[] }>(
        `/api/admin/ads/${c.id}/insights?datePreset=${datePreset}`
      )
      if (err || !result) throw new Error(err || "No data")
      setSeries((prev) => ({ ...prev, [c.id]: result.series || [] }))
    } catch (e: unknown) {
      setSeriesError(e instanceof Error ? e.message : "Could not load performance.")
    } finally {
      setSeriesLoading(null)
    }
  }

  async function dismissJob(job: BoostJob) {
    setDismissingJobId(job.id)
    try {
      const { error: err } = await api.delete(`/api/admin/ads/jobs/${job.id}`)
      if (err) throw new Error(err)
      await fetchOverview(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not dismiss boost request." })
    } finally {
      setDismissingJobId(null)
    }
  }

  function onBoostQueued(text: string) {
    setShowBoost(false)
    setMessage({ type: "success", text })
    void fetchOverview(true)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <TrendingUp size={22} className="text-primary" />
            Ads Manager
          </h1>
          <p className="mt-1 text-sm text-muted">
            Boost listings and track Meta ad performance{data?.account ? ` · ${data.account.name}` : ""}
          </p>
          {data?.limits && (
            <p className="mt-1 text-xs text-muted">
              Spend cap: up to {money(data.limits.maxDailyBudgetCents / 100, data.account?.currency || "KES")}/day per boost,
              and {money(data.limits.maxActiveDailyCents / 100, data.account?.currency || "KES")}/day across all live and queued boosts.
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value)}
            className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            aria-label="Date range"
          >
            {DATE_PRESETS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => { void fetchOverview() }}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-gray-50 transition-all"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShowBoost(true)}
            disabled={!data?.configured}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover transition-all disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={16} />
            Boost a listing
          </button>
        </div>
      </div>

      {message && (
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm",
            message.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          )}
        >
          {message.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-auto text-xs font-medium underline">Dismiss</button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <span className="break-words">{error}</span>
            {adsPermissionProblem && (
              <p className="mt-1.5 text-xs text-red-800">
                The Meta login does not have ad permissions. Click Reconnect Facebook / Instagram on the
                Properties page and allow ads access. Also make sure the ad account is shared with that
                Facebook user, or with the system user, in Meta Business Settings.
              </p>
            )}
          </div>
          <button onClick={() => setError("")} className="ml-auto shrink-0 text-xs font-medium underline">Dismiss</button>
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card py-20">
          <Loader2 size={24} className="animate-spin text-muted" />
        </div>
      ) : !data ? null : !data.configured ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          <p className="font-semibold flex items-center gap-2">
            <AlertCircle size={18} />
            Meta ads are not connected yet
          </p>
          <p className="mt-2">{data.reason}</p>
          {data.missing && data.missing.length > 0 && (
            <p className="mt-2">
              Missing backend values:{" "}
              <span className="font-mono text-xs">{data.missing.join(", ")}</span>
            </p>
          )}
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Active ads" value={`${summary?.activeCampaigns ?? 0} / ${summary?.totalCampaigns ?? 0}`} />
            <StatCard label="Spend" value={money(summary?.spend ?? 0, currency)} />
            <StatCard label="Impressions" value={compactNumber(summary?.impressions ?? 0)} />
            <StatCard label="Reach" value={compactNumber(summary?.reach ?? 0)} />
            <StatCard label="Clicks" value={compactNumber(summary?.clicks ?? 0)} />
            <StatCard label="CTR / CPC" value={`${(summary?.ctr ?? 0).toFixed(2)}% · ${money(summary?.cpc ?? 0, currency)}`} />
          </div>

          {/* Boost jobs */}
          {data.jobs && data.jobs.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted flex items-center gap-1.5">
                <Clock size={13} />
                Recent boost requests
              </p>
              <div className="space-y-2">
                {data.jobs.map((job) => (
                  <div key={job.id} className="flex flex-wrap items-start gap-2 text-sm">
                    <span className="font-medium text-foreground">{job.propertyTitle}</span>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                        job.status === "done"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : job.status === "failed"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-blue-200 bg-blue-50 text-blue-700"
                      )}
                    >
                      {job.status === "queued" || job.status === "creating" ? "Creating…" : job.status === "done" ? "Started" : "Failed"}
                    </span>
                    {(job.error || job.message) && (
                      <span className={cn("text-xs break-words", job.status === "failed" ? "text-red-600" : "text-muted")}>
                        {job.status === "failed" ? job.error || job.message : job.message}
                      </span>
                    )}
                    {job.status !== "queued" && job.status !== "creating" && (
                      <button
                        type="button"
                        onClick={() => { void dismissJob(job) }}
                        disabled={dismissingJobId === job.id}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-muted hover:text-foreground hover:bg-gray-50 transition-colors disabled:opacity-50"
                      >
                        {dismissingJobId === job.id && <Loader2 size={11} />}
                        Dismiss
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Campaigns */}
          {data.campaigns.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <BarChart3 size={36} className="mx-auto mb-3 text-muted/40" />
              <p className="text-sm font-medium text-foreground">No boosted listings yet</p>
              <p className="mt-1 text-sm text-muted">Click “Boost a listing” to create your first Meta ad.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {data.campaigns.map((c) => {
                const st = statusMeta(c.effectiveStatus)
                const running = c.effectiveStatus === "ACTIVE"
                const title = c.property?.title || c.name
                const open = detailId === c.id
                const points = series[c.id] || []
                const maxSpend = Math.max(...points.map((p) => p.spend), 0.01)
                const siteUrl = c.property
                  ? `${process.env.NEXT_PUBLIC_SITE_URL || "https://allpropertylink.com"}/properties/${encodeURIComponent((c.property.city || "kenya").toLowerCase())}/${c.property.slug}`
                  : null
                return (
                  <div key={c.id} className="rounded-xl border border-border bg-card shadow-sm">
                    <div className="flex flex-wrap items-start gap-3 p-4">
                      {c.property?.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={absUpload(c.property.coverImage)}
                          alt={title}
                          className="h-16 w-20 shrink-0 rounded-lg object-cover bg-muted/10"
                        />
                      ) : (
                        <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-muted/10 text-muted">
                          <BarChart3 size={20} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-foreground">{title}</p>
                          <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", st.className)}>
                            {st.label}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          {c.property ? `${c.property.city} · ` : ""}
                          Started {formatDate(c.startTime || c.createdTime)}
                          {c.dailyBudget != null ? ` · ${money(c.dailyBudget / 100, currency)}/day` : ""}
                          {c.stopTime ? ` · ends ${formatDate(c.stopTime)}` : ""}
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-5">
                          <Metric label="Spend" value={money(c.insights.spend, currency)} />
                          <Metric label="Impressions" value={compactNumber(c.insights.impressions)} />
                          <Metric label="Reach" value={compactNumber(c.insights.reach)} />
                          <Metric label="Clicks" value={compactNumber(c.insights.clicks)} />
                          <Metric
                            label="CTR · CPC"
                            value={`${c.insights.ctr.toFixed(2)}% · ${money(c.insights.cpc, currency)}`}
                          />
                        </div>
                      </div>
                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-col sm:items-stretch">
                        <button
                          type="button"
                          onClick={() => { void toggleStatus(c) }}
                          disabled={actionId === c.id}
                          className={cn(
                            "inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50",
                            running
                              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          )}
                        >
                          {actionId === c.id && <Loader2 size={13} />}
                          {running ? "Pause" : "Resume"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBudgetEditId(budgetEditId === c.id ? null : c.id)
                            setBudgetInput(c.dailyBudget != null ? String(c.dailyBudget / 100) : "5")
                          }}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
                        >
                          Budget
                        </button>
                        <button
                          type="button"
                          onClick={() => { void toggleDetail(c) }}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
                        >
                          {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          Performance
                        </button>
                        {siteUrl && (
                          <a
                            href={siteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/5 transition-colors"
                          >
                            <ExternalLink size={12} />
                            Listing
                          </a>
                        )}
                      </div>
                    </div>

                    {budgetEditId === c.id && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
                        <label className="text-xs font-medium text-muted" htmlFor={`budget-${c.id}`}>
                          New daily budget ({currency})
                        </label>
                        <input
                          id={`budget-${c.id}`}
                          type="number"
                          min={1}
                          step="0.5"
                          value={budgetInput}
                          onChange={(e) => setBudgetInput(e.target.value)}
                          className="w-28 rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                        />
                        <button
                          type="button"
                          onClick={() => { void saveBudget(c) }}
                          disabled={actionId === c.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover disabled:opacity-50"
                        >
                          {actionId === c.id && <Loader2 size={12} />}
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setBudgetEditId(null)}
                          className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-foreground"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {open && (
                      <div className="border-t border-border px-4 py-4">
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
                          Daily performance · {DATE_PRESETS.find((p) => p.value === datePreset)?.label || datePreset}
                        </p>
                        {seriesLoading === c.id ? (
                          <div className="flex items-center gap-2 text-sm text-muted">
                            <Loader2 size={15} className="animate-spin" /> Loading performance…
                          </div>
                        ) : seriesError && points.length === 0 ? (
                          <p className="text-sm text-red-600">{seriesError}</p>
                        ) : points.length === 0 ? (
                          <p className="text-sm text-muted">No performance data for this period yet.</p>
                        ) : (
                          <div>
                            <div className="flex h-36 items-end gap-1.5">
                              {points.map((p) => {
                                const h = Math.max(4, Math.round((p.spend / maxSpend) * 100))
                                return (
                                  <div key={p.date} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                                    <div
                                      className="w-full max-w-10 rounded-t-md bg-primary/70 transition-colors hover:bg-primary"
                                      style={{ height: `${h}%` }}
                                      title={`${p.date}: ${money(p.spend, currency)} · ${p.clicks} clicks · ${p.impressions} impressions`}
                                    />
                                    <span className="w-full truncate text-center text-[10px] text-muted">
                                      {p.date ? p.date.slice(5) : ""}
                                    </span>
                                  </div>
                                )
                              })}
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
                              <Metric label="Total spend" value={money(points.reduce((s, p) => s + p.spend, 0), currency)} />
                              <Metric label="Total clicks" value={compactNumber(points.reduce((s, p) => s + p.clicks, 0))} />
                              <Metric label="Total impressions" value={compactNumber(points.reduce((s, p) => s + p.impressions, 0))} />
                              <Metric label="Avg. CTR" value={`${(points.reduce((s, p) => s + p.ctr, 0) / points.length).toFixed(2)}%`} />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}

      {showBoost && (
        <BoostModal
          currency={currency}
          onClose={() => setShowBoost(false)}
          onQueued={onBoostQueued}
        />
      )}
    </div>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 break-words text-lg font-bold leading-tight text-foreground tabular-nums" title={value}>{value}</p>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-muted">{label}</p>
      <p className="break-words font-semibold text-foreground tabular-nums">{value}</p>
    </div>
  )
}

function BoostModal({
  currency,
  onClose,
  onQueued,
}: {
  currency: string
  onClose: () => void
  onQueued: (message: string) => void
}) {
  const [query, setQuery] = useState("")
  const [properties, setProperties] = useState<Property[]>([])
  const [propsLoading, setPropsLoading] = useState(false)
  const [propsError, setPropsError] = useState("")
  const [selected, setSelected] = useState<Property | null>(null)
  const [dailyBudget, setDailyBudget] = useState("5")
  const [durationDays, setDurationDays] = useState("7")
  const [specialCategory, setSpecialCategory] = useState("NONE")
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState("")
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
    const t = setTimeout(() => { void loadProperties(query.trim()) }, 300)
    return () => clearTimeout(t)
  }, [query, loadProperties])

  async function submit() {
    if (!selected) {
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
    setSubmitting(true)
    setFormError("")
    try {
      const { data, error } = await api.post<{ queued?: boolean; message?: string }>("/api/admin/ads/boost", {
        propertyId: selected.id,
        dailyBudget: Math.round(budget * 100),
        durationDays: Math.round(days),
        specialAdCategory: specialCategory,
      })
      if (error || !data) throw new Error(error || "Boost failed")
      onQueued(data.message || `Boost for "${selected.title}" queued.`)
    } catch (e: unknown) {
      setFormError(e instanceof Error ? e.message : "Boost failed")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-foreground">Boost a listing</h2>
            <p className="mt-0.5 text-xs text-muted">Creates and starts a Meta traffic campaign for the listing.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-gray-100 hover:text-foreground" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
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
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={absUpload(p.coverImage)} alt={p.title} className="h-10 w-12 shrink-0 rounded-md object-cover bg-muted/10" />
                      ) : (
                        <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-md bg-muted/10 text-muted">
                          <BarChart3 size={15} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{p.title}</p>
                        <p className="truncate text-xs text-muted">
                          {p.city} · {p.isPublished ? "Published" : "Not published"}
                        </p>
                      </div>
                      {active && <CheckCircle2 size={16} className="shrink-0 text-primary" />}
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="boost-budget" className="block text-xs font-medium text-muted mb-1">
                Daily budget ({currency})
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
              <label htmlFor="boost-days" className="block text-xs font-medium text-muted mb-1">
                Duration (days)
              </label>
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
              <label htmlFor="boost-category" className="block text-xs font-medium text-muted mb-1">
                Special ad category
              </label>
              <select
                id="boost-category"
                value={specialCategory}
                onChange={(e) => setSpecialCategory(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              >
                {SPECIAL_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          {selected && (
            <p className="rounded-xl bg-primary/5 px-3 py-2.5 text-xs text-foreground">
              Will boost <strong>{selected.title}</strong> at <strong>{money(Number(dailyBudget) || 0, currency)}/day</strong> for{" "}
              <strong>{durationDays || "0"} day{Number(durationDays) === 1 ? "" : "s"}</strong>. The ad starts
              immediately and targets Facebook and Instagram users in Kenya.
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
            className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => { void submit() }}
            disabled={submitting || !selected}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <Loader2 size={14} />}
            {submitting ? "Starting…" : "Start boost"}
          </button>
        </div>
      </div>
    </div>
  )
}
