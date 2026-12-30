"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { absUpload } from "@/lib/img"
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  RefreshCw,
  Trash2,
  TrendingUp,
} from "@/components/ui/icons"

interface Snapshot {
  date: string
  likes: number | null
  comments: number | null
  shares: number | null
  saves: number | null
  reach: number | null
  error: string | null
  fetchedAt: string
}

interface SocialPost {
  id: string
  platform: string
  postId: string
  postUrl: string | null
  createdAt: string
  removed: boolean
  removedAt: string | null
  property: {
    id: string
    title: string
    city: string
    slug: string
    coverImage: string | null
  } | null
  socialPost?: { id: string; label: string | null; coverImage: string | null } | null
  latest: Snapshot | null
  history: Snapshot[]
}

interface Totals {
  posts: number
  likes: number
  comments: number
  shares: number
  saves: number
  reach: number
}

interface InsightsOverview {
  configured: { facebook: boolean; instagram: boolean; tiktok: boolean }
  refreshing: boolean
  lastRun: {
    trigger: string
    startedAt: string
    finishedAt?: string
    total: number
    ok: number
    failed: number
  } | null
  range?: { from: string; to: string }
  daily?: Array<{ date: string } & Totals>
  summary: Totals
  byPlatform: Record<string, Totals>
  posts: SocialPost[]
}

interface ClickDay {
  date: string
  PHONE: number
  WHATSAPP: number
  EMAIL: number
  CONTACT: number
  DETAIL: number
}

interface ClickReport {
  from: string
  to: string
  total: number
  byType: Record<string, number>
  byDay: ClickDay[]
  bySource: Array<{ source: string; count: number }>
  listings: Array<{
    targetType: string
    targetId: string
    title: string
    total: number
    phone: number
    whatsapp: number
  }>
}

function isoDaysAgo(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

function sourceLabel(source: string): string {
  return source
    .split("_")
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(" ")
}

const PLATFORM_TABS: { value: string; label: string }[] = [
  { value: "", label: "All platforms" },
  { value: "FACEBOOK", label: "Facebook" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "TIKTOK", label: "TikTok" },
]

function compactNumber(value: number | null): string {
  if (value == null) return "—"
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`
  return new Intl.NumberFormat("en-KE").format(Math.round(value))
}

function formatDate(iso: string | null): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

function platformMeta(platform: string): { label: string; className: string } {
  const p = platform.toUpperCase()
  if (p === "FACEBOOK") return { label: "Facebook", className: "border-blue-200 bg-blue-50 text-blue-700" }
  if (p === "INSTAGRAM") return { label: "Instagram", className: "border-pink-200 bg-pink-50 text-pink-700" }
  if (p === "TIKTOK") return { label: "TikTok", className: "border-slate-200 bg-slate-50 text-slate-700" }
  return { label: p || "Unknown", className: "border-border bg-muted/10 text-muted" }
}

function money(value: number, currency: string): string {
  const amount = Number.isFinite(value) ? value : 0
  const cur = (currency || "KES").toUpperCase()
  try {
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

const BOOST_CATEGORIES = [
  { value: "NONE", label: "None" },
  { value: "HOUSING", label: "Housing" },
  { value: "EMPLOYMENT", label: "Employment" },
  { value: "CREDIT", label: "Credit" },
  { value: "SOCIAL_ISSUES_ELECTIONS_POLITICS", label: "Social issues / politics" },
]

interface BoostConfig {
  configured: boolean
  message?: string
  limits: { maxDailyBudgetCents: number; maxActiveDailyCents: number }
  currency: string | null
  error?: string
}

export default function SocialInsightsPage() {
  const [platform, setPlatform] = useState("")
  const [from, setFrom] = useState(() => isoDaysAgo(29))
  const [to, setTo] = useState(() => isoDaysAgo(0))
  const [data, setData] = useState<InsightsOverview | null>(null)
  const [clicks, setClicks] = useState<ClickReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [boostPost, setBoostPost] = useState<SocialPost | null>(null)
  const [boostConfig, setBoostConfig] = useState<BoostConfig | null>(null)
  const [boostBudget, setBoostBudget] = useState("5")
  const [boostDays, setBoostDays] = useState("7")
  const [boostCategory, setBoostCategory] = useState("NONE")
  const [boostSubmitting, setBoostSubmitting] = useState(false)
  const [boostError, setBoostError] = useState("")
  const [removePost, setRemovePost] = useState<SocialPost | null>(null)
  const [removeBusy, setRemoveBusy] = useState(false)
  const [removeError, setRemoveError] = useState("")

  const fetchOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError("")
    try {
      const query = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      const [{ data: result, error: err }, clickRes] = await Promise.all([
        api.get<InsightsOverview>(`/api/admin/social-insights${query}`),
        api.get<ClickReport>(`/api/admin/social-insights/clicks${query}`),
      ])
      if (err || !result) throw new Error(err || "No data")
      setData(result)
      if (clickRes.data) setClicks(clickRes.data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load social insights.")
    } finally {
      if (!silent) setLoading(false)
    }
  }, [from, to])

  useEffect(() => {
    void (async () => { await fetchOverview() })()
  }, [fetchOverview])

  // Poll while a refresh run is in progress.
  useEffect(() => {
    if (!data?.refreshing) return
    const t = setTimeout(() => { void fetchOverview(true) }, 4000)
    return () => clearTimeout(t)
  }, [data, fetchOverview])

  async function startRefresh() {
    setRefreshing(true)
    setMessage(null)
    try {
      const { data: result, error: err } = await api.post<{ message?: string }>("/api/admin/social-insights/refresh", {})
      if (err || !result) throw new Error(err || "Could not start refresh.")
      setMessage({ type: "success", text: result.message || "Refresh started." })
      await fetchOverview(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not start refresh." })
    } finally {
      setRefreshing(false)
    }
  }

  async function openBoost(post: SocialPost) {
    setBoostPost(post)
    setBoostBudget("5")
    setBoostDays("7")
    setBoostCategory("NONE")
    setBoostError("")
    setBoostConfig(null)
    try {
      const { data: cfg } = await api.get<BoostConfig>("/api/admin/ads/boost-config")
      if (cfg) setBoostConfig(cfg)
    } catch {
      // The modal still works with defaults; the server checks the caps.
    }
  }

  async function submitBoost() {
    if (!boostPost) return
    const budget = Number(boostBudget)
    const days = Number(boostDays)
    if (!Number.isFinite(budget) || budget < 1) {
      setBoostError("Daily budget must be at least 1.00.")
      return
    }
    if (!Number.isFinite(days) || days < 1 || days > 90) {
      setBoostError("Duration must be between 1 and 90 days.")
      return
    }
    setBoostSubmitting(true)
    setBoostError("")
    try {
      const { data: result, error: err } = await api.post<{ queued?: boolean; message?: string }>("/api/admin/ads/boost", {
        metaPostId: boostPost.id,
        dailyBudget: Math.round(budget * 100),
        durationDays: Math.round(days),
        specialAdCategory: boostCategory,
      })
      if (err || !result) throw new Error(err || "Boost failed")
      setMessage({ type: "success", text: result.message || "Post boost queued. It starts in a few seconds. Check Ads Manager for the result." })
      setBoostPost(null)
    } catch (e: unknown) {
      setBoostError(e instanceof Error ? e.message : "Boost failed")
    } finally {
      setBoostSubmitting(false)
    }
  }

  async function confirmRemove() {
    if (!removePost) return
    setRemoveBusy(true)
    setRemoveError("")
    try {
      const { data: result, error: err } = await api.delete<{ success?: boolean; message?: string }>(
        `/api/admin/social/meta-posts/${removePost.id}`
      )
      if (err || !result) throw new Error(err || "Could not remove the post")
      setMessage({ type: "success", text: result.message || "Post removed." })
      setRemovePost(null)
      await fetchOverview(true)
    } catch (e: unknown) {
      setRemoveError(e instanceof Error ? e.message : "Could not remove the post")
    } finally {
      setRemoveBusy(false)
    }
  }

  const posts = (data?.posts || []).filter((p) => !platform || p.platform === platform)
  const summary = data?.summary
  const busy = refreshing || Boolean(data?.refreshing)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <BarChart3 size={22} className="text-primary" />
            Social Insights
          </h1>
          <p className="mt-1 text-sm text-muted">
            Likes, comments, shares, saves and reach for each Facebook, Instagram and TikTok post. Saved once a day.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-muted">
            From
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => setFrom(e.target.value)}
              className="ml-1 rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
            />
          </label>
          <label className="text-xs text-muted">
            To
            <input
              type="date"
              value={to}
              min={from}
              onChange={(e) => setTo(e.target.value)}
              className="ml-1 rounded-lg border border-border bg-card px-2 py-1.5 text-xs text-foreground"
            />
          </label>
          <button
            type="button"
            onClick={() => { void fetchOverview() }}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-gray-50 transition-all"
          >
            <RefreshCw size={15} />
            Reload
          </button>
          <button
            type="button"
            onClick={() => { void startRefresh() }}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover transition-all disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? <Loader2 size={15} /> : <RefreshCw size={15} />}
            {busy ? "Collecting…" : "Collect now"}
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
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
          <button onClick={() => setError("")} className="ml-auto text-xs font-medium underline">Dismiss</button>
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card py-20">
          <Loader2 size={24} className="animate-spin text-muted" />
        </div>
      ) : !data ? null : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Posts" value={compactNumber(summary?.posts ?? 0)} />
            <StatCard label="Likes" value={compactNumber(summary?.likes ?? 0)} />
            <StatCard label="Comments" value={compactNumber(summary?.comments ?? 0)} />
            <StatCard label="Shares" value={compactNumber(summary?.shares ?? 0)} />
            <StatCard label="Saves" value={compactNumber(summary?.saves ?? 0)} />
            <StatCard label="Reach" value={compactNumber(summary?.reach ?? 0)} />
          </div>

          {/* Last run info */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Clock size={12} />
              {data.lastRun
                ? `Last collection: ${data.lastRun.finishedAt ? formatDate(data.lastRun.finishedAt) : formatDate(data.lastRun.startedAt)} · ${data.lastRun.ok}/${data.lastRun.total} posts saved${data.lastRun.failed ? `, ${data.lastRun.failed} failed` : ""}`
                : "No collection has run yet. Click “Collect now” to get the first snapshot."}
            </span>
            {!data.configured.tiktok && (
              <span>TikTok is not connected yet.</span>
            )}
          </div>

          {/* Platform filter */}
          <div className="flex flex-wrap items-center gap-2">
            {PLATFORM_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setPlatform(tab.value)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                  platform === tab.value
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-card text-muted hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {clicks && (
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">Contact button clicks</p>
                <span className="text-xs text-muted">
                  {formatDate(clicks.from)} – {formatDate(clicks.to)} · one person counts once per listing per button per day
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="All clicks" value={compactNumber(clicks.total)} />
                <StatCard label="Call" value={compactNumber(clicks.byType.PHONE ?? 0)} />
                <StatCard label="WhatsApp" value={compactNumber(clicks.byType.WHATSAPP ?? 0)} />
                <StatCard label="Email" value={compactNumber(clicks.byType.EMAIL ?? 0)} />
              </div>

              {clicks.bySource.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted">Source:</span>
                  {clicks.bySource.map((s) => (
                    <span key={s.source} className="rounded-full border border-border bg-muted/5 px-2 py-0.5 text-[11px] text-foreground">
                      {sourceLabel(s.source)}: {s.count}
                    </span>
                  ))}
                </div>
              )}

              {clicks.listings.length > 0 && (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10px] uppercase tracking-wide text-muted">
                        <th className="py-2 pr-3 font-medium">Listing</th>
                        <th className="py-2 pr-3 font-medium">Type</th>
                        <th className="py-2 pr-3 font-medium">Call</th>
                        <th className="py-2 pr-3 font-medium">WhatsApp</th>
                        <th className="py-2 pr-3 font-medium">All clicks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clicks.listings.slice(0, 10).map((row) => (
                        <tr key={`${row.targetType}:${row.targetId}`} className="border-b border-border/60 last:border-b-0">
                          <td className="py-2 pr-3 text-foreground">{row.title}</td>
                          <td className="py-2 pr-3 text-muted">{row.targetType === "SERVICE" ? "Service" : "Property"}</td>
                          <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(row.phone)}</td>
                          <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(row.whatsapp)}</td>
                          <td className="py-2 pr-3 tabular-nums font-semibold text-foreground">{compactNumber(row.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {clicks.byDay.length > 0 && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-xs font-medium text-muted">Clicks per day</summary>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-border text-[10px] uppercase tracking-wide text-muted">
                          <th className="py-2 pr-3 font-medium">Date</th>
                          <th className="py-2 pr-3 font-medium">Call</th>
                          <th className="py-2 pr-3 font-medium">WhatsApp</th>
                          <th className="py-2 pr-3 font-medium">Email</th>
                          <th className="py-2 pr-3 font-medium">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...clicks.byDay].reverse().map((row) => (
                          <tr key={row.date} className="border-b border-border/60 last:border-b-0">
                            <td className="py-2 pr-3 text-foreground">{formatDate(row.date)}</td>
                            <td className="py-2 pr-3 tabular-nums text-foreground">{row.PHONE}</td>
                            <td className="py-2 pr-3 tabular-nums text-foreground">{row.WHATSAPP}</td>
                            <td className="py-2 pr-3 tabular-nums text-foreground">{row.EMAIL}</td>
                            <td className="py-2 pr-3 tabular-nums font-semibold text-foreground">{row.PHONE + row.WHATSAPP + row.EMAIL + row.CONTACT + row.DETAIL}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              )}
            </div>
          )}

          {data.daily && data.daily.length > 0 && (
            <details className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <summary className="cursor-pointer text-sm font-semibold text-foreground">Post stats per day</summary>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[10px] uppercase tracking-wide text-muted">
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 pr-3 font-medium">Live posts</th>
                      <th className="py-2 pr-3 font-medium">Likes</th>
                      <th className="py-2 pr-3 font-medium">Comments</th>
                      <th className="py-2 pr-3 font-medium">Shares</th>
                      <th className="py-2 pr-3 font-medium">Saves</th>
                      <th className="py-2 pr-3 font-medium">Reach</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...data.daily].reverse().map((d) => (
                      <tr key={d.date} className="border-b border-border/60 last:border-b-0">
                        <td className="py-2 pr-3 text-foreground">{formatDate(d.date)}</td>
                        <td className="py-2 pr-3 tabular-nums text-foreground">{d.posts}</td>
                        <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(d.likes)}</td>
                        <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(d.comments)}</td>
                        <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(d.shares)}</td>
                        <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(d.saves)}</td>
                        <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(d.reach)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          {posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
              <TrendingUp size={36} className="mx-auto mb-3 text-muted/40" />
              <p className="text-sm font-medium text-foreground">No social posts yet</p>
              <p className="mt-1 text-sm text-muted">
                Share a listing to Facebook, Instagram or TikTok. Its stats will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => {
                const pm = platformMeta(post.platform)
                const title = post.property?.title || post.socialPost?.label || "Deleted listing"
                const cover = post.property?.coverImage || post.socialPost?.coverImage || null
                const latest = post.latest
                const open = openId === post.id
                return (
                  <div key={post.id} className="rounded-xl border border-border bg-card shadow-sm">
                    <div className="flex flex-wrap items-start gap-3 p-4">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={absUpload(cover)}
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
                          <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", pm.className)}>
                            {pm.label}
                          </span>
                          {post.removed && (
                            <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              Removed
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted">
                          Posted {formatDate(post.createdAt)}
                          {post.property?.city ? ` · ${post.property.city}` : post.socialPost ? " · Free post" : ""}
                          {post.removed ? ` · Removed ${formatDate(post.removedAt)}` : ""}
                          {latest ? ` · ${post.removed ? "Last stats" : "Stats"} ${formatDate(latest.date)}` : " · No stats yet"}
                        </p>
                        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-5">
                          <Metric label="Likes" value={compactNumber(latest?.likes ?? null)} />
                          <Metric label="Comments" value={compactNumber(latest?.comments ?? null)} />
                          <Metric label="Shares" value={compactNumber(latest?.shares ?? null)} />
                          <Metric label="Saves" value={compactNumber(latest?.saves ?? null)} />
                          <Metric label="Reach" value={compactNumber(latest?.reach ?? null)} />
                        </div>
                        {latest?.error && (
                          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
                            <AlertCircle size={13} className="mt-0.5 shrink-0" />
                            <span className="break-words">{latest.error}</span>
                          </p>
                        )}
                      </div>
                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-col sm:items-stretch">
                        {post.postUrl && (
                          <a
                            href={post.postUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/5 transition-colors"
                          >
                            <ExternalLink size={12} />
                            View post
                          </a>
                        )}
                        {!post.removed && (post.platform === "FACEBOOK" || post.platform === "INSTAGRAM") && post.postId && (
                          <button
                            type="button"
                            onClick={() => { void openBoost(post) }}
                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary-hover transition-colors"
                          >
                            <TrendingUp size={12} />
                            Boost post
                          </button>
                        )}
                        {!post.removed && (
                          <button
                            type="button"
                            onClick={() => { setRemovePost(post); setRemoveError(""); setMessage(null) }}
                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 size={12} />
                            Remove
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setOpenId(open ? null : post.id)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
                        >
                          {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          Daily snapshots
                        </button>
                      </div>
                    </div>

                    {open && (
                      <div className="border-t border-border px-4 py-4">
                        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">
                          Daily snapshots
                        </p>
                        {post.history.length === 0 ? (
                          <p className="text-sm text-muted">
                            No snapshots saved yet. Click “Collect now” to fetch stats for this post.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[520px] text-left text-xs">
                              <thead>
                                <tr className="border-b border-border text-[10px] uppercase tracking-wide text-muted">
                                  <th className="py-2 pr-3 font-medium">Date</th>
                                  <th className="py-2 pr-3 font-medium">Likes</th>
                                  <th className="py-2 pr-3 font-medium">Comments</th>
                                  <th className="py-2 pr-3 font-medium">Shares</th>
                                  <th className="py-2 pr-3 font-medium">Saves</th>
                                  <th className="py-2 pr-3 font-medium">Reach</th>
                                </tr>
                              </thead>
                              <tbody>
                                {[...post.history].reverse().map((s) => (
                                  <tr key={s.date} className="border-b border-border/60 last:border-b-0">
                                    <td className="py-2 pr-3 text-foreground">{formatDate(s.date)}</td>
                                    <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(s.likes)}</td>
                                    <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(s.comments)}</td>
                                    <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(s.shares)}</td>
                                    <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(s.saves)}</td>
                                    <td className="py-2 pr-3 tabular-nums text-foreground">{compactNumber(s.reach)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            {post.platform === "TIKTOK" && (
                              <p className="mt-2 text-[11px] text-muted">
                                TikTok does not provide saves or reach. Those stay empty for TikTok posts.
                              </p>
                            )}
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

      {boostPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={() => { if (!boostSubmitting) setBoostPost(null) }}>
          <div
            className="w-full max-w-md rounded-xl border border-border bg-card p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Boost this post</h2>
                <p className="mt-1 line-clamp-2 text-sm text-muted">
                  {(boostPost.property?.title || boostPost.socialPost?.label || "Social post").trim()}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {postPlatformLabel(boostPost.platform)} · Posted {formatDate(boostPost.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBoostPost(null)}
                disabled={boostSubmitting}
                className="rounded-lg p-1 text-muted hover:bg-gray-100"
                aria-label="Close"
              >
                <CheckCircle2 size={16} className="hidden" />
                <span aria-hidden="true">×</span>
              </button>
            </div>

            {boostConfig && !boostConfig.configured && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {boostConfig.message || "Meta ads are not configured on the server."}
              </p>
            )}
            {boostConfig?.limits && (
              <p className="mt-3 text-xs text-muted">
                Cap: up to {money(boostConfig.limits.maxDailyBudgetCents / 100, boostConfig.currency || "KES")}/day per boost,
                and {money(boostConfig.limits.maxActiveDailyCents / 100, boostConfig.currency || "KES")}/day in total.
              </p>
            )}
            {boostConfig?.error && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
                <AlertCircle size={13} className="mt-0.5 shrink-0" />
                <span className="break-words">{boostConfig.error}</span>
              </p>
            )}

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="post-boost-budget" className="mb-1 block text-xs font-medium text-muted">
                  Daily budget ({boostConfig?.currency || "KES"})
                </label>
                <input
                  id="post-boost-budget"
                  type="number"
                  min={1}
                  step="0.01"
                  value={boostBudget}
                  onChange={(e) => setBoostBudget(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div>
                <label htmlFor="post-boost-days" className="mb-1 block text-xs font-medium text-muted">
                  Duration (days)
                </label>
                <input
                  id="post-boost-days"
                  type="number"
                  min={1}
                  max={90}
                  value={boostDays}
                  onChange={(e) => setBoostDays(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </div>
              <div>
                <label htmlFor="post-boost-category" className="mb-1 block text-xs font-medium text-muted">
                  Special ad category
                </label>
                <select
                  id="post-boost-category"
                  value={boostCategory}
                  onChange={(e) => setBoostCategory(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                >
                  {BOOST_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <p className="mt-3 rounded-lg bg-primary/5 px-3 py-2 text-xs text-foreground">
              This ad boosts the existing {postPlatformLabel(boostPost.platform)} post. It starts right away and
              targets Facebook and Instagram users in Kenya. Total budget:{" "}
              <strong>{money((Number(boostBudget) || 0) * (Number(boostDays) || 0), boostConfig?.currency || "KES")}</strong>.
            </p>
            {boostError && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-red-600">
                <AlertCircle size={13} className="mt-0.5 shrink-0" />
                <span className="break-words">{boostError}</span>
              </p>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setBoostPost(null)}
                disabled={boostSubmitting}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => { void submitBoost() }}
                disabled={boostSubmitting || boostConfig?.configured === false}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
              >
                {boostSubmitting && <Loader2 size={14} className="animate-spin" />}
                {boostSubmitting ? "Starting…" : "Start boost"}
              </button>
            </div>
          </div>
        </div>
      )}

      {removePost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={() => { if (!removeBusy) setRemovePost(null) }}>
          <div
            className="w-full max-w-sm rounded-xl border border-border bg-card p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                <Trash2 size={16} />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-foreground">Remove this post?</h2>
                <p className="mt-1 line-clamp-2 text-sm text-muted">
                  {(removePost.property?.title || removePost.socialPost?.label || "Social post").trim()}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {postPlatformLabel(removePost.platform)} · Posted {formatDate(removePost.createdAt)}
                </p>
              </div>
            </div>
            <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              This deletes the post from {postPlatformLabel(removePost.platform)} itself. It can no longer be seen or
              boosted. This cannot be undone.
            </p>
            {removeError && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-red-600">
                <AlertCircle size={13} className="mt-0.5 shrink-0" />
                <span className="break-words">{removeError}</span>
              </p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setRemovePost(null)}
                disabled={removeBusy}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => { void confirmRemove() }}
                disabled={removeBusy}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {removeBusy && <Loader2 size={14} className="animate-spin" />}
                {removeBusy ? "Removing…" : "Remove post"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function postPlatformLabel(platform: string): string {
  const p = platform.toUpperCase()
  if (p === "FACEBOOK") return "Facebook"
  if (p === "INSTAGRAM") return "Instagram"
  if (p === "TIKTOK") return "TikTok"
  return p || "Post"
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 truncate text-lg font-bold text-foreground tabular-nums" title={value}>{value}</p>
    </div>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-muted">{label}</p>
      <p className="font-semibold text-foreground tabular-nums">{value}</p>
    </div>
  )
}
