"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { absUpload } from "@/lib/img"
import { money, compactNumber } from "@/lib/format"
import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Eye,
  Loader2,
  Plus,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from "@/components/ui/icons"

import { DATE_PRESETS } from "@/lib/ads-constants"
import { formatDate, campaignStatusMeta, boostJobStatusMeta } from "@/lib/ads-utils"
import { StatCard } from "@/components/shared/StatCard"
import { Metric } from "@/components/shared/Metric"
import { BoostModal } from "@/components/shared/BoostModal"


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

  async function loadSeries(c: CampaignRow) {
    setSeriesError("")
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

  async function toggleDetail(c: CampaignRow) {
    if (detailId === c.id) {
      setDetailId(null)
      return
    }
    setDetailId(c.id)
    setSeriesError("")
    if (series[c.id]) return
    await loadSeries(c)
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
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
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
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={datePreset}
            onChange={(e) => {
              // The cached performance series belongs to the previous date range.
              setDatePreset(e.target.value)
              setSeries({})
              setDetailId(null)
            }}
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
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-gray-50 transition-all disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : undefined} />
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
          <span className="min-w-0 flex-1 break-words">{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-auto shrink-0 text-xs font-medium underline">Dismiss</button>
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
            <StatCard label="Active ads" value={`${summary?.activeCampaigns ?? 0} / ${summary?.totalCampaigns ?? 0}`} icon={<TrendingUp size={15} />} />
            <StatCard label="Spend" value={money(summary?.spend ?? 0, currency)} icon={<Wallet size={15} />} />
            <StatCard label="Impressions" value={compactNumber(summary?.impressions ?? 0)} icon={<Eye size={15} />} />
            <StatCard label="Reach" value={compactNumber(summary?.reach ?? 0)} icon={<Users size={15} />} />
            <StatCard label="Clicks" value={compactNumber(summary?.clicks ?? 0)} icon={<Activity size={15} />} />
            <StatCard
              label="CTR / CPC"
              value={`${(summary?.ctr ?? 0).toFixed(2)}% · ${money(summary?.cpc ?? 0, currency)}`}
              icon={<BarChart3 size={15} />}
            />
          </div>

          {/* Boost jobs */}
          {data.jobs && data.jobs.length > 0 && (
            <div className="rounded-xl border border-border bg-card p-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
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
                        boostJobStatusMeta(job.status).className
                      )}
                    >
                      {boostJobStatusMeta(job.status).label}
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
              <button
                type="button"
                onClick={() => setShowBoost(true)}
                disabled={!data?.configured}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover transition-all disabled:opacity-50"
              >
                <Plus size={16} />
                Boost a listing
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {data.campaigns.map((c) => {
                const st = campaignStatusMeta(c.effectiveStatus)
                const running = c.effectiveStatus === "ACTIVE"
                const title = c.property?.title || c.name
                const open = detailId === c.id
                const points = series[c.id] || []
                const maxSpend = Math.max(...points.map((p) => p.spend), 0.01)
                const totalSpend = points.reduce((s, p) => s + p.spend, 0)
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
                          <p className="truncate text-sm font-semibold text-foreground" title={title}>{title}</p>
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
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-2.5">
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
                        {budgetEditId === c.id ? "Close budget" : "Edit budget"}
                      </button>
                      <button
                        type="button"
                        onClick={() => { void toggleDetail(c) }}
                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
                      >
                        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        {open ? "Hide performance" : "Performance"}
                      </button>
                      {siteUrl && (
                        <a
                          href={siteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/5 transition-colors"
                        >
                          <ExternalLink size={12} />
                          Open listing
                        </a>
                      )}
                    </div>

                    {budgetEditId === c.id && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 bg-muted/20 px-4 py-3">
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
                          Save budget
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
                          <div className="flex items-center gap-2 text-sm text-red-600">
                            <AlertCircle size={14} />
                            <span>{seriesError}</span>
                            <button
                              type="button"
                              onClick={() => { void loadSeries(c) }}
                              className="ml-2 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium hover:bg-red-50"
                            >
                              Retry
                            </button>
                          </div>
                        ) : points.length === 0 ? (
                          <p className="text-sm text-muted">No performance data for this period yet.</p>
                        ) : (
                          <div>
                            <div className="rounded-lg border border-border/70 bg-background p-3">
                              <div className="mb-2 flex items-center justify-between text-[11px] text-muted">
                                <span>Spend per day</span>
                                <span>Peak {money(maxSpend, currency)}</span>
                              </div>
                              <div className="flex h-36 items-end gap-1.5" role="img" aria-label="Daily spend bar chart">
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
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-4">
                              <Metric label="Total spend" value={money(totalSpend, currency)} />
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
