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
  MoreVertical,
  Plus,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from "@/components/ui/icons"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { DATE_PRESETS } from "@/lib/ads-constants"
import { formatDate, campaignStatusMeta, boostJobStatusMeta } from "@/lib/ads-utils"
import { StatCard } from "@/components/shared/StatCard"
import { Metric } from "@/components/shared/Metric"
import { BoostModal } from "@/components/shared/BoostModal"
import { PlatformBadge } from "@/components/shared/PlatformBadge"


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
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "paused" | "other">("all")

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
  const allCampaigns = data?.campaigns || []
  const activeCampaigns = allCampaigns.filter((c) => c.effectiveStatus === "ACTIVE")
  const pausedCampaigns = allCampaigns.filter((c) => c.effectiveStatus.toUpperCase().includes("PAUSED"))
  const otherCampaigns = allCampaigns.filter(
    (c) => c.effectiveStatus !== "ACTIVE" && !c.effectiveStatus.toUpperCase().includes("PAUSED")
  )
  const shownCampaigns =
    statusFilter === "active"
      ? activeCampaigns
      : statusFilter === "paused"
        ? pausedCampaigns
        : statusFilter === "other"
          ? otherCampaigns
          : allCampaigns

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
          <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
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
            <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                <Clock size={13} />
                Recent boost requests
              </p>
              <div className="space-y-1.5 sm:space-y-2">
                {data.jobs.map((job) => {
                  const bst = boostJobStatusMeta(job.status)
                  const finished = job.status !== "queued" && job.status !== "creating"
                  return (
                    <div key={job.id} className="flex items-start gap-2.5 rounded-lg border border-border/70 p-2.5 sm:p-3">
                      {job.postPlatform ? (
                        <PlatformBadge platform={job.postPlatform} className="mt-0.5 ring-0" />
                      ) : (
                        <span className={cn("mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold", bst.className)}>
                          {(job.propertyTitle || "?").slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{job.propertyTitle}</p>
                        <p className="mt-0.5 truncate text-[11px] text-muted">
                          {job.postPlatform
                            ? `${job.postPlatform === "FACEBOOK" ? "Facebook" : job.postPlatform === "INSTAGRAM" ? "Instagram" : "TikTok"} post`
                            : "Listing"}{" "}
                          · {formatDate(job.createdAt)} · {bst.label}
                        </p>
                        {(job.error || job.message) && (
                          <p className={cn("mt-0.5 line-clamp-2 break-words text-[11px]", job.status === "failed" ? "text-red-600" : "text-muted")} title={job.status === "failed" ? job.error || job.message : job.message}>
                            {job.status === "failed" ? job.error || job.message : job.message}
                          </p>
                        )}
                      </div>
                      {finished && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="-mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-gray-100 hover:text-foreground"
                              aria-label={`Actions for boost request ${job.propertyTitle}`}
                            >
                              {dismissingJobId === job.id ? <Loader2 size={14} /> : <MoreVertical size={16} />}
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            <DropdownMenuItem
                              disabled={dismissingJobId === job.id}
                              onSelect={() => { void dismissJob(job) }}
                            >
                              Dismiss request
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Campaigns */}
          {allCampaigns.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-foreground">Campaigns ({shownCampaigns.length})</p>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "paused" | "other")}
                aria-label="Filter campaigns by status"
                className="ml-auto rounded-lg border border-border bg-card px-2.5 py-1 text-xs text-foreground"
              >
                <option value="all">All ({allCampaigns.length})</option>
                <option value="active">Active ({activeCampaigns.length})</option>
                <option value="paused">Paused ({pausedCampaigns.length})</option>
                <option value="other">Other ({otherCampaigns.length})</option>
              </select>
            </div>
          )}
          {allCampaigns.length === 0 ? (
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
          ) : shownCampaigns.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <p className="text-sm font-medium text-foreground">No campaigns match this filter</p>
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className="mt-3 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50"
              >
                Show all campaigns
              </button>
            </div>
          ) : (
            <div className="space-y-2 sm:space-y-3">
              {shownCampaigns.map((c) => {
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
                    <div className="flex items-start gap-2.5 p-3 sm:gap-3 sm:p-4">
                      <div className="relative shrink-0">
                        {c.property?.coverImage ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={absUpload(c.property.coverImage)}
                            alt={title}
                            className="h-12 w-12 rounded-lg object-cover bg-muted/10 sm:h-16 sm:w-20"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted/10 text-muted sm:h-16 sm:w-20">
                            <BarChart3 size={18} />
                          </div>
                        )}
                        <span
                          className={cn(
                            "absolute -bottom-1 -right-1 inline-flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-card",
                            running ? "bg-emerald-500" : st.label === "Paused" ? "bg-amber-500" : "bg-slate-400"
                          )}
                          title={st.label}
                        >
                          <TrendingUp size={10} className="text-white" />
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-1.5">
                          <p className="min-w-0 flex-1 truncate text-sm font-semibold leading-snug text-foreground" title={title}>{title}</p>
                          <button
                            type="button"
                            onClick={() => { void toggleStatus(c) }}
                            disabled={actionId === c.id}
                            className={cn(
                              "hidden shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 sm:inline-flex",
                              running
                                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            )}
                          >
                            {actionId === c.id && <Loader2 size={12} />}
                            {running ? "Pause" : "Resume"}
                          </button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                className="-mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-gray-100 hover:text-foreground"
                                aria-label={`Actions for ${title}`}
                              >
                                <MoreVertical size={16} />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem disabled={actionId === c.id} onSelect={() => { void toggleStatus(c) }}>
                                {actionId === c.id ? <Loader2 size={14} className="mr-2" /> : <TrendingUp size={14} className="mr-2" />}
                                {running ? "Pause campaign" : "Resume campaign"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => {
                                  setBudgetEditId(budgetEditId === c.id ? null : c.id)
                                  setBudgetInput(c.dailyBudget != null ? String(c.dailyBudget / 100) : "5")
                                }}
                              >
                                <Wallet size={14} className="mr-2" />
                                {budgetEditId === c.id ? "Close budget" : "Edit budget"}
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => { void toggleDetail(c) }}>
                                {open ? <ChevronUp size={14} className="mr-2" /> : <ChevronDown size={14} className="mr-2" />}
                                {open ? "Hide performance" : "Performance"}
                              </DropdownMenuItem>
                              {siteUrl && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem asChild>
                                    <a href={siteUrl} target="_blank" rel="noopener noreferrer">
                                      <ExternalLink size={14} className="mr-2" />
                                      Open listing
                                    </a>
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted sm:text-[11px]">
                          <span className={cn("rounded border px-1.5 py-0.5 font-medium", st.className)}>{st.label}</span>
                          {c.property?.city && <span>{c.property.city}</span>}
                          <span>Started {formatDate(c.startTime || c.createdTime)}</span>
                          {c.dailyBudget != null && <span>· {money(c.dailyBudget / 100, currency)}/day</span>}
                          {c.stopTime && <span>· ends {formatDate(c.stopTime)}</span>}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] sm:mt-2 sm:text-xs">
                          <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                            <span className="text-[10px] uppercase tracking-wide text-muted/80">Spend</span>
                            <span className="font-semibold tabular-nums text-foreground">{money(c.insights.spend, currency)}</span>
                          </span>
                          <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                            <span className="text-[10px] uppercase tracking-wide text-muted/80">Impr.</span>
                            <span className="font-semibold tabular-nums text-foreground">{compactNumber(c.insights.impressions)}</span>
                          </span>
                          <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                            <span className="text-[10px] uppercase tracking-wide text-muted/80">Reach</span>
                            <span className="font-semibold tabular-nums text-foreground">{compactNumber(c.insights.reach)}</span>
                          </span>
                          <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                            <span className="text-[10px] uppercase tracking-wide text-muted/80">Clicks</span>
                            <span className="font-semibold tabular-nums text-foreground">{compactNumber(c.insights.clicks)}</span>
                          </span>
                          <span className="inline-flex items-baseline gap-1 whitespace-nowrap">
                            <span className="text-[10px] uppercase tracking-wide text-muted/80">CTR · CPC</span>
                            <span className="font-semibold tabular-nums text-foreground">
                              {c.insights.ctr.toFixed(2)}% · {money(c.insights.cpc, currency)}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {budgetEditId === c.id && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-border/60 bg-muted/20 px-3 py-3 sm:px-4">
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
                      <div className="border-t border-border px-3 py-3 sm:px-4 sm:py-4">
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
