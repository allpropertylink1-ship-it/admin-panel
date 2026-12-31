"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { absUpload } from "@/lib/img"
import { compactNumber } from "@/lib/format"
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  MessageCircle,
  MoreVertical,
  RefreshCw,
  Star,
  Trash2,
  TrendingUp,
  Users,
} from "@/components/ui/icons"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDate, postPlatformMeta, sourceLabel, isoDaysAgo } from "@/lib/ads-utils"
import { StatCard } from "@/components/shared/StatCard"
import { PlatformBadge } from "@/components/shared/PlatformBadge"
import { BoostModal, type BoostTarget } from "@/components/shared/BoostModal"
import { ConfirmModal } from "@/components/shared/ConfirmModal"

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
  archived: boolean
  archivedAt: string | null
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
  progress?: { done: number; total: number; ok: number; failed: number } | null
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

type StatusFilter = "live" | "archived" | "removed" | "all"
type BulkAction = "archive" | "unarchive" | "delete"
type ConfirmState =
  | { kind: "remove"; post: SocialPost }
  | { kind: "delete"; post: SocialPost }
  | { kind: "bulk-delete"; ids: string[] }

const PLATFORM_TABS: { value: string; label: string }[] = [
  { value: "", label: "All platforms" },
  { value: "FACEBOOK", label: "Facebook" },
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "TIKTOK", label: "TikTok" },
]

export default function SocialInsightsPage() {
  const [platform, setPlatform] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("live")
  const [from, setFrom] = useState(() => isoDaysAgo(29))
  const [to, setTo] = useState(() => isoDaysAgo(0))
  const [data, setData] = useState<InsightsOverview | null>(null)
  const [clicks, setClicks] = useState<ClickReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [message, setMessage] = useState<{
    type: "success" | "error"
    text: string
    href?: string
    hrefLabel?: string
  } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [boostTargets, setBoostTargets] = useState<BoostTarget[] | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState("")
  const wasCollecting = useRef(false)
  const selectAllRef = useRef<HTMLInputElement>(null)

  const fetchOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError("")
    try {
      const query = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      // Fresh reads: polling and Reload must not hit the in-memory GET cache.
      const [{ data: result, error: err }, clickRes] = await Promise.all([
        api.getFresh<InsightsOverview>(`/api/admin/social-insights${query}`),
        api.getFresh<ClickReport>(`/api/admin/social-insights/clicks${query}`),
      ])
      if (err || !result) throw new Error(err || "No data")
      setData(result)
      if (clickRes.data) setClicks(clickRes.data)
      if (result.refreshing) {
        wasCollecting.current = true
      } else if (wasCollecting.current) {
        wasCollecting.current = false
        const run = result.lastRun
        if (run) {
          const failed = run.failed || 0
          const ok = run.ok || 0
          setMessage({
            type: failed > 0 ? "error" : "success",
            text: `Collection finished: ${ok} of ${run.total} posts saved${failed > 0 ? `, ${failed} failed. Open a card to see why.` : "."}`,
          })
        }
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load social insights.")
    } finally {
      if (!silent) setLoading(false)
    }
  }, [from, to])

  useEffect(() => {
    void (async () => { await fetchOverview() })()
  }, [fetchOverview])

  // Poll while a refresh run is in progress. Fresh reads show progress and the end of the run.
  useEffect(() => {
    if (!data?.refreshing) return
    wasCollecting.current = true
    const t = setTimeout(() => { void fetchOverview(true) }, 2000)
    return () => clearTimeout(t)
  }, [data, fetchOverview])

  async function startRefresh() {
    setRefreshing(true)
    setMessage(null)
    try {
      const { data: result, error: err } = await api.post<{ message?: string }>("/api/admin/social-insights/refresh", {})
      if (err || !result) throw new Error(err || "Could not start refresh.")
      setMessage({ type: "success", text: result.message || "Refresh started." })
      wasCollecting.current = true
      await fetchOverview(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not start refresh." })
    } finally {
      setRefreshing(false)
    }
  }

  function onBoostQueued(text: string, meta?: { href?: string; label?: string }) {
    setBoostTargets(null)
    setMessage({ type: "success", text, href: meta?.href, hrefLabel: meta?.label })
  }

  function clearSelection() {
    setSelected(new Set())
  }

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function setArchived(post: SocialPost, archived: boolean) {
    setMessage(null)
    try {
      const { error: err } = await api.patch<{ success?: boolean }>(
        `/api/admin/social-insights/${post.id}/archive`,
        { archived }
      )
      if (err) throw new Error(err)
      setMessage({ type: "success", text: archived ? "Post archived. Find it under Archived." : "Post restored." })
      setSelected((prev) => {
        if (!prev.has(post.id)) return prev
        const next = new Set(prev)
        next.delete(post.id)
        return next
      })
      await fetchOverview(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not update the post." })
    }
  }

  async function runBulk(action: BulkAction, ids: string[]) {
    if (ids.length === 0) return
    setActionBusy(true)
    setActionError("")
    setMessage(null)
    try {
      const { data: result, error: err } = await api.post<{ success?: boolean; count?: number }>(
        "/api/admin/social-insights/bulk",
        { action, ids }
      )
      if (err || !result) throw new Error(err || "Could not update the posts.")
      const count = result.count ?? ids.length
      const verb = action === "archive" ? "archived" : action === "unarchive" ? "restored" : "deleted"
      setMessage({ type: "success", text: `${count} ${count === 1 ? "post" : "posts"} ${verb}.` })
      setConfirm(null)
      clearSelection()
      await fetchOverview(true)
    } catch (e: unknown) {
      const text = e instanceof Error ? e.message : "Could not update the posts."
      if (confirm) setActionError(text)
      else setMessage({ type: "error", text })
    } finally {
      setActionBusy(false)
    }
  }

  async function confirmAction() {
    if (!confirm) return
    if (confirm.kind === "bulk-delete") {
      await runBulk("delete", confirm.ids)
      return
    }
    const post = confirm.post
    setActionBusy(true)
    setActionError("")
    setMessage(null)
    try {
      if (confirm.kind === "remove") {
        const { data: result, error: err } = await api.delete<{ success?: boolean; message?: string }>(
          `/api/admin/social/meta-posts/${post.id}`
        )
        if (err || !result) throw new Error(err || "Could not remove the post")
        setMessage({ type: "success", text: result.message || "Post removed from the platform." })
      } else {
        const { data: result, error: err } = await api.delete<{ success?: boolean }>(
          `/api/admin/social-insights/${post.id}`
        )
        if (err || !result) throw new Error(err || "Could not delete the post record")
        setMessage({ type: "success", text: "Post record deleted." })
        if (openId === post.id) setOpenId(null)
      }
      setConfirm(null)
      setSelected((prev) => {
        if (!prev.has(post.id)) return prev
        const next = new Set(prev)
        next.delete(post.id)
        return next
      })
      await fetchOverview(true)
    } catch (e: unknown) {
      setActionError(e instanceof Error ? e.message : "Could not update the post.")
    } finally {
      setActionBusy(false)
    }
  }

  const allPosts = data?.posts || []
  const liveCount = allPosts.filter((p) => !p.removed && !p.archived).length
  const archivedCount = allPosts.filter((p) => p.archived).length
  const removedCount = allPosts.filter((p) => !p.archived && p.removed).length

  const posts = allPosts.filter((p) => {
    if (platform && p.platform !== platform) return false
    if (statusFilter === "live") return !p.archived && !p.removed
    if (statusFilter === "archived") return p.archived
    if (statusFilter === "removed") return !p.archived && p.removed
    return true
  })
  const selectedPosts = posts.filter((p) => selected.has(p.id))
  const allVisibleSelected = posts.length > 0 && selectedPosts.length === posts.length
  const canBoostPost = (p: SocialPost) =>
    !p.removed && !p.archived && (p.platform === "FACEBOOK" || p.platform === "INSTAGRAM") && Boolean(p.postId)
  const archivableSelected = selectedPosts.filter((p) => !p.archived)
  const unarchivableSelected = selectedPosts.filter((p) => p.archived)
  const boostableSelected = selectedPosts.filter(canBoostPost)
  const postTitle = (p: SocialPost) => (p.property?.title || p.socialPost?.label || "Social post").trim()

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = selectedPosts.length > 0 && !allVisibleSelected
    }
  }, [selectedPosts.length, allVisibleSelected])

  const summary: Totals | undefined =
    platform && data?.byPlatform?.[platform] ? data.byPlatform[platform] : data?.summary
  const busy = refreshing || Boolean(data?.refreshing)

  const platformSummary: Record<string, string> = {
    live: `Live (${liveCount})`,
    archived: `Archived (${archivedCount})`,
    removed: `Removed (${removedCount})`,
    all: `All statuses (${allPosts.length})`,
  }

  function confirmProps(state: ConfirmState) {
    if (state.kind === "bulk-delete") {
      const n = state.ids.length
      return {
        title: `Delete ${n} post ${n === 1 ? "record" : "records"}?`,
        description: "This deletes the saved cards and their stats from this panel only. The posts on Facebook, Instagram and TikTok are not touched. This cannot be undone.",
        confirmText: "Delete records",
        itemTitle: undefined as string | undefined,
        itemSubtitle: undefined as string | undefined,
        itemIcon: <Trash2 size={16} />,
      }
    }
    const post = state.post
    const title = (post.property?.title || post.socialPost?.label || "Social post").trim()
    const pm = postPlatformMeta(post.platform)
    const subtitle = `${pm.label} · Posted ${formatDate(post.createdAt)}`
    if (state.kind === "remove") {
      return {
        title: `Remove this post from ${pm.label}?`,
        description: `This deletes the post on ${pm.label} itself. It can no longer be seen or boosted. The card stays here as Removed. This cannot be undone.`,
        confirmText: `Remove from ${pm.label}`,
        itemTitle: title,
        itemSubtitle: subtitle,
        itemIcon: <Trash2 size={16} />,
      }
    }
    return {
      title: "Delete this post record?",
      description: `This deletes the card and its saved stats from this panel only. The post on ${pm.label} is not touched. This cannot be undone.`,
      confirmText: "Delete record",
      itemTitle: title,
      itemSubtitle: subtitle,
      itemIcon: <Trash2 size={16} />,
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground">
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
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-gray-50 transition-all disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : undefined} />
            Reload
          </button>
          <button
            type="button"
            onClick={() => { void startRefresh() }}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover transition-all disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={15} className={busy ? "animate-spin" : undefined} />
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
          <span className="min-w-0 flex-1 break-words">{message.text}</span>
          {message.href && (
            <a href={message.href} className="shrink-0 text-xs font-semibold underline">
              {message.hrefLabel || "Open"}
            </a>
          )}
          <button onClick={() => setMessage(null)} className="ml-auto shrink-0 text-xs font-medium underline">Dismiss</button>
        </div>
      )}

      {busy && (
        <div className="flex items-center gap-2.5 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5 text-xs text-foreground">
          <Loader2 size={14} className="shrink-0 animate-spin text-primary" />
          <span className="min-w-0 flex-1">
            {data?.progress && data.progress.total > 0
              ? `Collecting stats… ${data.progress.done} of ${data.progress.total} posts checked.`
              : "Collecting stats from Facebook, Instagram and TikTok…"}
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="shrink-0" />
          <span className="min-w-0 flex-1 break-words">{error}</span>
          <button onClick={() => setError("")} className="ml-auto shrink-0 text-xs font-medium underline">Dismiss</button>
        </div>
      )}

      {loading && !data ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card py-20">
          <Loader2 size={24} className="animate-spin text-muted" />
        </div>
      ) : !data ? null : (
        <>
          {/* Compact summary: 3 columns on mobile, 6 on desktop */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
            <StatCard label="Posts" value={compactNumber(summary?.posts ?? 0)} icon={<FileText size={15} />} />
            <StatCard label="Likes" value={compactNumber(summary?.likes ?? 0)} icon={<Star size={15} />} />
            <StatCard label="Comments" value={compactNumber(summary?.comments ?? 0)} icon={<MessageCircle size={15} />} />
            <StatCard label="Shares" value={compactNumber(summary?.shares ?? 0)} icon={<ExternalLink size={15} />} />
            <StatCard label="Saves" value={compactNumber(summary?.saves ?? 0)} icon={<BadgeCheck size={15} />} />
            <StatCard label="Reach" value={compactNumber(summary?.reach ?? 0)} icon={<Users size={15} />} />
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

          {/* Filters: compact platform tabs + status select */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {PLATFORM_TABS.map((tab) => {
                const count = tab.value
                  ? data.byPlatform?.[tab.value]?.posts ?? 0
                  : data.summary.posts
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => { setPlatform(tab.value); clearSelection() }}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                      platform === tab.value
                        ? "border-primary bg-primary text-white"
                        : "border-border bg-card text-muted hover:text-foreground"
                    )}
                  >
                    {tab.label}
                    <span className={cn("text-[10px] tabular-nums", platform === tab.value ? "text-white/75" : "text-muted/80")}>
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value as StatusFilter); clearSelection() }}
              aria-label="Filter by status"
              className="ml-auto rounded-lg border border-border bg-card px-2.5 py-1 text-xs text-foreground"
            >
              {(Object.keys(platformSummary) as StatusFilter[]).map((key) => (
                <option key={key} value={key}>{platformSummary[key]}</option>
              ))}
            </select>
          </div>

          {clicks && (
            <details className="group rounded-xl border border-border bg-card p-4 shadow-sm">
              <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
                <span className="text-sm font-semibold text-foreground">Contact button clicks</span>
                <span className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>All: {compactNumber(clicks.total)}</span>
                  <span>· Call: {compactNumber(clicks.byType.PHONE ?? 0)}</span>
                  <span>· WhatsApp: {compactNumber(clicks.byType.WHATSAPP ?? 0)}</span>
                  <span>· Email: {compactNumber(clicks.byType.EMAIL ?? 0)}</span>
                  <ChevronDown size={14} className="transition-transform group-open:rotate-180" />
                </span>
              </summary>
              <p className="mt-1 text-xs text-muted">
                {formatDate(clicks.from)} – {formatDate(clicks.to)} · one person counts once per listing per button per day
              </p>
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
            </details>
          )}

          {data.daily && data.daily.length > 0 && (
            <details className="group rounded-xl border border-border bg-card p-4 shadow-sm">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                <span>Post stats per day</span>
                <ChevronDown size={14} className="text-muted transition-transform group-open:rotate-180" />
              </summary>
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
              <p className="text-sm font-medium text-foreground">No social posts to show</p>
              <p className="mt-1 text-sm text-muted">
                {allPosts.length === 0
                  ? "Share a listing to Facebook, Instagram or TikTok. Its stats will appear here."
                  : statusFilter === "archived" && archivedCount === 0
                    ? "No archived posts. Use the ⋯ menu on a card to archive it."
                    : "No posts match the current filters."}
              </p>
            </div>
          ) : (
            <>
              {/* Select all + bulk actions */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted">
                  <input
                    ref={selectAllRef}
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={(e) => setSelected(e.target.checked ? new Set(posts.map((p) => p.id)) : new Set())}
                    className="h-4 w-4 accent-primary"
                    aria-label="Select all shown posts"
                  />
                  Select all
                </label>
                {selectedPosts.length > 0 && (
                  <>
                    <span className="text-xs font-medium text-foreground">{selectedPosts.length} selected</span>
                    {boostableSelected.length > 0 && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() =>
                          setBoostTargets(boostableSelected.map((p) => ({ id: p.id, title: postTitle(p) })))
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-white hover:bg-primary-hover disabled:opacity-50"
                      >
                        <TrendingUp size={12} />
                        Boost selected ({boostableSelected.length})
                      </button>
                    )}
                    {archivableSelected.length > 0 && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => { void runBulk("archive", archivableSelected.map((p) => p.id)) }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-gray-50 disabled:opacity-50"
                      >
                        <Archive size={12} />
                        Archive{archivableSelected.length < selectedPosts.length ? ` (${archivableSelected.length})` : ""}
                      </button>
                    )}
                    {unarchivableSelected.length > 0 && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => { void runBulk("unarchive", unarchivableSelected.map((p) => p.id)) }}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-gray-50 disabled:opacity-50"
                      >
                        <ArchiveRestore size={12} />
                        Unarchive{unarchivableSelected.length < selectedPosts.length ? ` (${unarchivableSelected.length})` : ""}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => {
                        setActionError("")
                        setConfirm({ kind: "bulk-delete", ids: selectedPosts.map((p) => p.id) })
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={12} />
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="text-xs font-medium text-muted underline"
                    >
                      Clear
                    </button>
                  </>
                )}
                <span className="ml-auto text-[11px] text-muted">{posts.length} shown</span>
              </div>

              <div className="space-y-2 sm:space-y-3">
                {posts.map((post) => {
                  const title = post.property?.title || post.socialPost?.label || "Deleted listing"
                  const pm = postPlatformMeta(post.platform)
                  const cover = post.property?.coverImage || post.socialPost?.coverImage || null
                  const latest = post.latest
                  const open = openId === post.id
                  const checked = selected.has(post.id)
                  const metrics: Array<[string, number | null | undefined]> = latest
                    ? [
                        ["Likes", latest.likes],
                        ["Comments", latest.comments],
                        ["Shares", latest.shares],
                        ["Saves", latest.saves],
                        ["Reach", latest.reach],
                      ]
                    : []
                  const hasStats = metrics.some(([, value]) => value != null)
                  const canBoost = canBoostPost(post)
                  const statusText = post.archived
                    ? `Archived${post.archivedAt ? ` ${formatDate(post.archivedAt)}` : ""}`
                    : post.removed
                      ? `Removed${post.removedAt ? ` ${formatDate(post.removedAt)}` : ""}`
                      : latest
                        ? `Stats ${formatDate(latest.date)}`
                        : "No stats yet"
                  const place = post.property?.city || (post.socialPost ? "Free post" : "")
                  return (
                    <div
                      key={post.id}
                      className={cn(
                        "rounded-xl border border-border bg-card shadow-sm",
                        checked ? "ring-2 ring-primary/25" : "",
                        (post.archived || post.removed) && "bg-muted/[0.03]"
                      )}
                    >
                      <div className="flex items-start gap-2.5 p-3 sm:gap-3 sm:p-4">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelected(post.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-primary"
                          aria-label={`Select ${title}`}
                        />
                        <div className="relative shrink-0">
                          {cover ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={absUpload(cover)}
                              alt={title}
                              className="h-12 w-12 rounded-lg object-cover bg-muted/10 sm:h-16 sm:w-20"
                            />
                          ) : (
                            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted/10 text-muted sm:h-16 sm:w-20">
                              <BarChart3 size={18} />
                            </div>
                          )}
                          <PlatformBadge platform={post.platform} className="absolute -bottom-1 -right-1" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start gap-1.5">
                            <p className="min-w-0 flex-1 line-clamp-2 text-sm font-semibold leading-snug text-foreground sm:truncate" title={title}>
                              {title}
                            </p>
                            {canBoost && (
                              <button
                                type="button"
                                onClick={() => setBoostTargets([{ id: post.id, title }])}
                                className="hidden shrink-0 items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-white hover:bg-primary-hover sm:inline-flex"
                              >
                                <TrendingUp size={12} />
                                Boost
                              </button>
                            )}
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
                              <DropdownMenuContent align="end" className="w-52">
                                {post.postUrl && (
                                  <DropdownMenuItem asChild>
                                    <a href={post.postUrl} target="_blank" rel="noopener noreferrer">
                                      <ExternalLink size={14} className="mr-2" />
                                      View on {pm.label}
                                    </a>
                                  </DropdownMenuItem>
                                )}
                                {canBoost && (
                                  <DropdownMenuItem onSelect={() => setBoostTargets([{ id: post.id, title }])}>
                                    <TrendingUp size={14} className="mr-2" />
                                    Boost post
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem onSelect={() => setOpenId(open ? null : post.id)}>
                                  {open ? <ChevronUp size={14} className="mr-2" /> : <ChevronDown size={14} className="mr-2" />}
                                  {open ? "Hide snapshots" : "Daily snapshots"}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                {post.archived ? (
                                  <DropdownMenuItem onSelect={() => { void setArchived(post, false) }}>
                                    <ArchiveRestore size={14} className="mr-2" />
                                    Unarchive
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem onSelect={() => { void setArchived(post, true) }}>
                                    <Archive size={14} className="mr-2" />
                                    Archive
                                  </DropdownMenuItem>
                                )}
                                {!post.removed && post.platform !== "INSTAGRAM" && (
                                  <DropdownMenuItem onSelect={() => { setActionError(""); setConfirm({ kind: "remove", post }) }}>
                                    <Trash2 size={14} className="mr-2" />
                                    Remove from {pm.label}
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem
                                  variant="destructive"
                                  onSelect={() => { setActionError(""); setConfirm({ kind: "delete", post }) }}
                                >
                                  <Trash2 size={14} className="mr-2" />
                                  Delete record
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>

                          <p className="mt-0.5 truncate text-[11px] text-muted sm:text-xs" title={`${pm.label} · Posted ${formatDate(post.createdAt)}${place ? ` · ${place}` : ""} · ${statusText}`}>
                            {pm.label} · Posted {formatDate(post.createdAt)}
                            {place ? ` · ${place}` : ""} · {statusText}
                          </p>

                          {hasStats ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] sm:mt-2 sm:text-xs">
                              {metrics.map(([label, value]) => (
                                <span key={label} className="inline-flex items-baseline gap-1 whitespace-nowrap">
                                  <span className="text-[10px] uppercase tracking-wide text-muted/80">{label}</span>
                                  <span className="font-semibold tabular-nums text-foreground">{compactNumber(value ?? null)}</span>
                                </span>
                              ))}
                            </div>
                          ) : (
                            !latest?.error && (
                              <p className="mt-1 text-[11px] text-muted">
                                {post.removed ? "No stats were saved." : "No stats yet."}
                              </p>
                            )
                          )}

                          {latest?.error && (
                            <p className="mt-1 flex items-start gap-1 text-[11px] text-amber-700">
                              <AlertCircle size={12} className="mt-0.5 shrink-0" />
                              <span className="line-clamp-2 break-words" title={latest.error}>{latest.error}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {open && (
                        <div className="border-t border-border px-3 py-3 sm:px-4 sm:py-4">
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted sm:mb-3">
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
            </>
          )}
        </>
      )}

      {boostTargets && boostTargets.length > 0 && (
        <BoostModal
          currency="KES"
          postTargets={boostTargets}
          onClose={() => setBoostTargets(null)}
          onQueued={onBoostQueued}
        />
      )}

      {confirm && (() => {
        const props = confirmProps(confirm)
        return (
          <ConfirmModal
            isOpen={confirm !== null}
            onClose={() => { if (!actionBusy) { setConfirm(null); setActionError("") } }}
            onConfirm={() => { void confirmAction() }}
            title={props.title}
            description={props.description}
            warningText={actionError || undefined}
            confirmText={props.confirmText}
            variant="danger"
            isLoading={actionBusy}
            itemTitle={props.itemTitle}
            itemSubtitle={props.itemSubtitle}
            itemIcon={props.itemIcon}
          />
        )
      })()}
    </div>
  )
}
