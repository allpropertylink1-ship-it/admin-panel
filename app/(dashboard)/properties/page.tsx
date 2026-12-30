"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { api, clearApiCache } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { BulkActionsBar } from "@/components/BulkActionsBar"
import {
  Eye, Globe, GlobeOff,
  AlertCircle, Building2, ExternalLink,
} from "@/components/ui/icons"
import { ExportButton } from "@/components/shared/ExportButton"
import { ListFreshness } from "@/components/shared/ListFreshness"
import { PropertyFilters } from "./PropertyFilters"
import { PropertyModal } from "./PropertyModal"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { ColumnDef, Row } from "@tanstack/react-table"

import type { Property, PropertiesResponse, MetaShareJob } from "./types"

const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
  APPROVED: { bg: "bg-green-100", text: "text-green-800", label: "Approved" },
  REJECTED: { bg: "bg-red-100", text: "text-red-800", label: "Rejected" },
  PENDING: { bg: "bg-amber-100", text: "text-amber-800", label: "Pending" },
  PENDING_APPROVAL: { bg: "bg-amber-100", text: "text-amber-800", label: "Pending approval" },
  PENDING_REVIEW: { bg: "bg-amber-100", text: "text-amber-800", label: "Pending review" },
  DRAFT: { bg: "bg-gray-100", text: "text-gray-700", label: "Draft" },
  EXPIRED: { bg: "bg-purple-100", text: "text-purple-800", label: "Expired" },
  ARCHIVED: { bg: "bg-gray-200", text: "text-gray-600", label: "Archived" },
}

const purposeTabs = [
  { key: "ALL", label: "All", purpose: "", type: "" },
  { key: "FOR_SALE", label: "For Sale", purpose: "FOR_SALE", type: "" },
  { key: "FOR_RENT_LONG_TERM", label: "For Rent", purpose: "FOR_RENT_LONG_TERM", type: "" },
  { key: "FOR_RENT_SHORT_TERM", label: "Airbnbs", purpose: "FOR_RENT_SHORT_TERM", type: "" },
  { key: "LAND", label: "Land", purpose: "", type: "LAND" },
] as const

const propertyColumns: ColumnDef<Property, any>[] = [
  {
    accessorKey: "title",
    id: "title",
    header: "Title",
    cell: ({ row }: { row: Row<Property> }) => (
      <p className="max-w-xs truncate text-sm font-medium text-foreground" title={row.original.title}>
        {row.original.title}
      </p>
    ),
    size: 200,
    enableSorting: true,
    enableHiding: false,
  },
  {
    accessorKey: "price",
    id: "price",
    header: "Price",
    cell: ({ row }: { row: Row<Property> }) => (
      <span className="whitespace-nowrap text-sm font-medium text-foreground">{formatRange(row.original)}</span>
    ),
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "type",
    id: "type",
    header: "Type",
    cell: ({ row }: { row: Row<Property> }) => (
      <div className="flex items-center gap-1.5 flex-wrap flex-shrink-0">
        <span className="text-sm text-muted">{typeLabel(row.original.propertyType)}</span>
        {purposeBadge(row.original.listingPurpose)}
        {landBadge(row.original.propertyType)}
        {multiUnitBadge(row.original)}
      </div>
    ),
    size: 160,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "city",
    id: "city",
    header: "City",
    cell: ({ row }: { row: Row<Property> }) => (
      <span className="text-sm text-muted">{row.original.city}</span>
    ),
    size: 120,
    enableSorting: true,
    enableHiding: true,
  },
  {
    accessorKey: "agent",
    id: "agent",
    header: "Agent",
    cell: ({ row }: { row: Row<Property> }) => (
      <span className="text-sm text-muted">
        {row.original.agent ? `${row.original.agent.firstName} ${row.original.agent.lastName}` : "—"}
      </span>
    ),
    size: 140,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "moderationStatus",
    id: "moderationStatus",
    header: "Status",
    cell: ({ row }: { row: Row<Property> }) => {
      const p = row.original
      const statusStyle = statusConfig[p.moderationStatus] || statusConfig.DRAFT
      return (
        <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", statusStyle.bg, statusStyle.text)}>
          {statusStyle.label}
        </span>
      )
    },
    size: 100,
    enableSorting: true,
    enableHiding: true,
  },
  {
    id: "meta",
    header: "Meta",
    cell: ({ row }: { row: Row<Property> }) => {
      const posts = row.original.metaPosts ?? []
      const job = row.original.metaShareJobs?.[0]
      const shortName = (platform: string) =>
        platform === "FACEBOOK" ? "FB" : platform === "INSTAGRAM" ? "IG" : platform === "TIKTOK" ? "TT" : platform
      const fullName = (platform: string) =>
        platform === "FACEBOOK" ? "Facebook" : platform === "INSTAGRAM" ? "Instagram" : platform === "TIKTOK" ? "TikTok" : platform
      const uniquePlatforms = (list: string[]) => Array.from(new Set(list.filter(Boolean)))

      // Real platform set: job results when present, else job platforms, else posts.
      const jobResults = Array.isArray(job?.results)
        ? (job!.results as Array<{ platform?: string }>).map((r) => String(r.platform ?? ""))
        : []
      const jobPlatforms = uniquePlatforms(
        jobResults.length > 0 ? jobResults : (job?.platforms ?? "").split(",")
      )
      const postPlatforms = uniquePlatforms(posts.map((p) => p.platform))
      const platforms = job ? jobPlatforms : postPlatforms
      const shortSet = platforms.map(shortName).join(" · ") || "—"
      const fullSet = platforms.map(fullName).join(", ")

      if (job && (job.status === "QUEUED" || job.status === "POSTING")) {
        return (
          <span className="text-xs font-medium text-amber-700" title={job.message ?? "Waiting in the share queue"}>
            {job.status === "QUEUED" ? "Queued" : "Posting"} ({shortSet})
          </span>
        )
      }
      if (job && (job.status === "FAILED" || job.status === "PARTIAL")) {
        return (
          <span
            className="text-xs font-medium text-red-700"
            title={job.message ?? "Share failed"}
          >
            {job.status === "PARTIAL" ? "Partial" : "Failed"} ({shortSet})
          </span>
        )
      }

      if (platforms.length === 0) return <span className="text-xs text-muted">—</span>
      const post = posts.find((p) => p.postUrl)
      if (!post?.postUrl) {
        return (
          <span className="text-xs font-medium text-green-700" title={`Posted to ${fullSet}`}>
            Posted ({shortSet})
          </span>
        )
      }
      return (
        <a
          href={post.postUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-green-700 hover:underline"
          title={`Posted to ${fullSet}`}
        >
          Posted ({shortSet})
          <ExternalLink size={10} className="shrink-0" />
        </a>
      )
    },
    size: 90,
    enableSorting: false,
    enableHiding: true,
  },
  {
    id: "clicks",
    header: "Clicks",
    cell: ({ row }: { row: Row<Property> }) => {
      const counts = row.original.clickCounts
      if (!counts || (counts.phone === 0 && counts.whatsapp === 0)) {
        return <span className="text-xs text-muted">—</span>
      }
      return (
        <span className="whitespace-nowrap text-xs text-muted" title={`Call clicks: ${counts.phone} · WhatsApp clicks: ${counts.whatsapp}`}>
          <span className="font-medium text-foreground">{counts.phone}</span> call ·{" "}
          <span className="font-medium text-foreground">{counts.whatsapp}</span> WhatsApp
        </span>
      )
    },
    size: 140,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "isPublished",
    id: "isPublished",
    header: "Published",
    cell: ({ row }: { row: Row<Property> }) => (
      <span className="text-center">
        {row.original.isPublished ? (
          <Globe size={16} className="mx-auto text-green-600" />
        ) : (
          <GlobeOff size={16} className="mx-auto text-muted/50" />
        )}
      </span>
    ),
    size: 80,
    enableSorting: false,
    enableHiding: true,
  },
]

function formatPrice(price: number | null, currency: string, listingPurpose?: string | null) {
  if (price == null) return "—"
  const formatted = new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
  }).format(price)
  if (listingPurpose === "FOR_RENT_SHORT_TERM") return `${formatted}/night`
  if (listingPurpose === "FOR_RENT_LONG_TERM") return `${formatted}/month`
  return formatted
}

function formatRange(p: Property) {
  if (!p.hasMultipleUnits || !p.units || p.units.length === 0) {
    return formatPrice(p.price, p.currency, p.listingPurpose)
  }
  const prices = p.units
    .map((u) => (typeof u.price === "number" ? u.price : Number(u.price)))
    .filter((n) => Number.isFinite(n) && n > 0)
  if (prices.length === 0) return formatPrice(p.price, p.currency, p.listingPurpose)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const fmt = (n: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: p.currency, minimumFractionDigits: 0 }).format(n)
  return min === max ? fmt(min) : `${fmt(min)} – ${fmt(max)}`
}

function multiUnitBadge(p: Property) {
  if (!p.hasMultipleUnits) return null
  const n = p.units?.length ?? 0
  return (
    <span className="ml-1.5 rounded-full bg-purple-500/10 px-1.5 py-0.5 text-[10px] font-medium text-purple-700">
      Multi-unit{n > 0 ? ` (${n})` : ""}
    </span>
  )
}

function typeLabel(type: string) {
  return type.charAt(0) + type.slice(1).toLowerCase()
}

function purposeBadge(purpose: string | null | undefined) {
  if (!purpose) return null
  return (
    <span className="ml-1.5 rounded-full bg-primary/5 px-1.5 py-0.5 text-[10px] font-medium text-primary">
      {purpose === "FOR_RENT_SHORT_TERM" ? "Airbnb" : purpose === "FOR_RENT_LONG_TERM" ? "Rent" : "Sale"}
    </span>
  )
}

function landBadge(type: string) {
  if (type !== "LAND") return null
  return (
    <span className="ml-1.5 rounded-full bg-teal/10 px-1.5 py-0.5 text-[10px] font-medium text-teal-700">
      Land & Plots
    </span>
  )
}

export default function PropertiesPage() {
  const [properties, setProperties] = useState<Property[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [searchInput, setSearchInput] = useState("")
  const [typeFilter, setTypeFilter] = useState("")
  const [purposeFilter, setPurposeFilter] = useState("")
  const [activeTab, setActiveTab] = useState<typeof purposeTabs[number]["key"]>("ALL")
  const [tabCounts, setTabCounts] = useState<Record<string, number>>({})
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showBin, setShowBin] = useState(false)
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null)
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)
  const [metaSharing, setMetaSharing] = useState<Record<string, boolean>>({})
  const [metaResult, setMetaResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [metaHealth, setMetaHealth] = useState<{ ok: boolean; warning: string | null; tiktokConnected?: boolean } | null>(null)
  const [shareTarget, setShareTarget] = useState<Property | null>(null)
  const [sharePlatforms, setSharePlatforms] = useState<string[]>(["FACEBOOK", "INSTAGRAM"])
  const [shareWhen, setShareWhen] = useState("")
  const [shareCaption, setShareCaption] = useState("")
  const [shareDrafting, setShareDrafting] = useState(false)
  // Share queue tracker: started when the admin queues posts, polls until every
  // job in this batch is finished, then stops.
  const [shareWatchStart, setShareWatchStart] = useState<number | null>(null)
  const [queueJobs, setQueueJobs] = useState<MetaShareJob[] | null>(null)
  const limit = 20

  const fetchTabCounts = useCallback(async () => {
    try {
      const counts: Record<string, number> = {}
      await Promise.all(
        purposeTabs.map(async (tab) => {
          const params = new URLSearchParams()
          params.set("limit", "1")
          if (tab.purpose) params.set("listingPurpose", tab.purpose)
          if (tab.type) params.set("type", tab.type)
          const { data } = await api.get<PropertiesResponse>(`/api/admin/properties?${params}`)
          counts[tab.key] = data?.pagination?.total || 0
        })
      )
      setTabCounts(counts)
    } catch {
      // ignore count errors
    }
  }, [])

  const fetchProperties = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      if (typeFilter) params.set("type", typeFilter)
      if (purposeFilter) params.set("listingPurpose", purposeFilter)
      if (showBin) params.set("deleted", "1")
      params.set("page", String(page))
      params.set("limit", String(limit))

      const { data: result, error } = await api.get<PropertiesResponse>(`/api/admin/properties?${params}`)
      if (error || !result) throw new Error(error || "No data")
      setProperties(result.properties)
      setTotal(result.pagination.total)
      setTotalPages(result.pagination.totalPages)
      setLastUpdated(Date.now())
    } catch {
      setError("Failed to load properties. Please try again.")
    } finally {
      setLoading(false)
    }
  }, [search, typeFilter, purposeFilter, page, showBin])

  useEffect(() => {
    void (async () => { await fetchProperties() })()
  }, [fetchProperties])

  useEffect(() => {
    setTimeout(() => { void fetchTabCounts() }, 0)
  }, [fetchTabCounts])

  useEffect(() => {
    void (async () => {
      try {
        const { data } = await api.get<{ ok: boolean; warning: string | null; tiktokConnected?: boolean }>("/api/admin/properties/meta-health")
        if (data) setMetaHealth(data)
      } catch {
        // health banner is optional
      }
    })()
    // Show the result of a connect flow that came back from Facebook/TikTok.
    const params = new URLSearchParams(window.location.search)
    const meta = params.get("meta")
    const tiktok = params.get("tiktok")
    if (meta) {
      setMetaResult(meta === "connected"
        ? { ok: true, message: "Facebook Page connected. Facebook and Instagram posting are ready." }
        : { ok: false, message: `Facebook connection failed: ${params.get("reason") || meta}` })
    }
    if (tiktok) {
      setMetaResult(tiktok === "connected"
        ? { ok: true, message: "TikTok connected." }
        : { ok: false, message: `TikTok connection failed: ${params.get("reason") || tiktok}` })
    }
  }, [])

  async function connectSocial(path: string) {
    try {
      const { data, error } = await api.post<{ url?: string }>(path, {})
      if (data?.url) {
        window.location.href = data.url
        return
      }
      setMetaResult({ ok: false, message: error || "Could not start the connection." })
    } catch (e) {
      setMetaResult({ ok: false, message: e instanceof Error ? e.message : "Could not start the connection." })
    }
  }

  // Poll the share queue while this batch has jobs that are not finished.
  useEffect(() => {
    if (shareWatchStart === null) return
    let cancelled = false
    let lastSig = ""
    let timer: ReturnType<typeof setTimeout> | null = null

    const poll = async () => {
      if (cancelled) return
      try {
        const { data } = await api.get<{ jobs: MetaShareJob[] }>("/api/admin/properties/meta-jobs")
        if (cancelled || !data?.jobs) return
        const mine = data.jobs
          .filter((j) => new Date(j.createdAt).getTime() >= shareWatchStart - 5000)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        setQueueJobs(mine)
        const sig = mine.map((j) => `${j.id}:${j.status}`).join(",")
        if (sig !== lastSig) {
          lastSig = sig
          void fetchProperties()
        }
        const stillRunning = mine.some((j) => j.status === "QUEUED" || j.status === "POSTING")
        if (stillRunning) {
          timer = setTimeout(() => { void poll() }, 5000)
        }
      } catch {
        // keep watching; try again shortly
        timer = setTimeout(() => { void poll() }, 5000)
      }
    }

    void poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [shareWatchStart, fetchProperties])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  function handleTabChange(tabKey: typeof purposeTabs[number]["key"]) {
    setActiveTab(tabKey)
    const tab = purposeTabs.find(t => t.key === tabKey)
    if (tab) {
      setPurposeFilter(tab.purpose)
      if (tab.type) {
        setTypeFilter(tab.type)
      } else {
        setTypeFilter((prev) => (prev === "LAND" ? "" : prev))
      }
      setPage(1)
    }
  }

  function syncTab(nextType: string, nextPurpose: string) {
    if (nextType === "LAND") {
      setActiveTab("LAND")
      return
    }
    if (!nextType && !nextPurpose) {
      setActiveTab("ALL")
      return
    }
    const match = purposeTabs.find((t) => !t.type && t.purpose === nextPurpose)
    setActiveTab(match ? match.key : "ALL")
  }

  function openPropertyDetail(prop: Property) {
    setSelectedProperty(prop)
  }

  function openShareDialog(p: Property) {
    const defaults = ["FACEBOOK", "INSTAGRAM"]
    if (metaHealth?.tiktokConnected) defaults.push("TIKTOK")
    setSharePlatforms(defaults)
    setShareWhen("")
    setShareCaption("")
    setShareTarget(p)
  }

  function listingFacts(p: Property): string[] {
    return [
      p.title,
      p.city ? `City: ${p.city}` : "",
      p.price != null ? `Price: ${p.currency || "KES"} ${Number(p.price).toLocaleString()}` : "",
      p.listingPurpose ? `Purpose: ${p.listingPurpose}` : "",
    ].filter(Boolean)
  }

  function fillListingTemplate(p: Property) {
    setShareCaption(
      `Just listed: ${p.title} in ${p.city || "Kenya"}${p.price != null ? ` — ${p.currency || "KES"} ${Number(p.price).toLocaleString()}` : ""}.\n\nSee photos and full details on All Property Link.`
    )
  }

  async function draftListingCaption(p: Property, platforms: string[]) {
    setShareDrafting(true)
    setMetaResult(null)
    try {
      const { data, error } = await api.post<{ text?: string }>("/api/admin/social/draft", {
        prompt: shareCaption.trim() || "Write a short caption for this property listing.",
        platform: platforms[0] || "FACEBOOK",
        kind: "listing",
        facts: listingFacts(p),
      })
      if (error || !data?.text) throw new Error(error || "AI draft failed.")
      setShareCaption(data.text)
    } catch (e) {
      setMetaResult({ ok: false, message: e instanceof Error ? e.message : "AI draft failed." })
    } finally {
      setShareDrafting(false)
    }
  }

  async function shareToMeta(p: Property, platforms: string[]) {
    if (platforms.length === 0) {
      setMetaResult({ ok: false, message: "Pick at least one platform." })
      return
    }
    // Only force re-post when every picked platform already has a post.
    // If one platform failed earlier, share just the missing platform.
    const postedPlatforms = new Set((p.metaPosts ?? []).map((m) => m.platform))
    const alreadyShared = platforms.length > 0 && platforms.every((pl) => postedPlatforms.has(pl))
    setMetaSharing((prev) => ({ ...prev, [p.id]: true }))
    setMetaResult(null)
    try {
      const body: Record<string, unknown> = { platforms }
      if (alreadyShared) body.force = true
      if (shareWhen) body.scheduledAt = new Date(shareWhen).toISOString()
      if (shareCaption.trim()) body.caption = shareCaption.trim()
      const { data, error } = await api.post<{ success: boolean; message?: string }>(
        `/api/admin/properties/${p.id}/share-meta`,
        body
      )
      if (error) throw new Error(error)
      setMetaResult({
        ok: true,
        message: `${data?.message || `"${p.title}" queued for sharing.`} Progress shows below.`,
      })
      setQueueJobs(null)
      setShareWatchStart(Date.now())
      setShareTarget(null)
      await fetchProperties()
    } catch (err: unknown) {
      setMetaResult({ ok: false, message: err instanceof Error ? err.message : "Share to Meta failed." })
    } finally {
      setMetaSharing((prev) => { const next = { ...prev }; delete next[p.id]; return next })
    }
  }

  async function removeFromMeta(p: Property) {
    setMetaSharing((prev) => ({ ...prev, [p.id]: true }))
    setMetaResult(null)
    try {
      const { data, error } = await api.delete<{ success: boolean; message?: string }>(
        `/api/admin/properties/${p.id}/share-meta`
      )
      if (error) throw new Error(error)
      setMetaResult({ ok: true, message: data?.message || `Social posts removed for "${p.title}".` })
      await fetchProperties()
    } catch (err: unknown) {
      setMetaResult({ ok: false, message: err instanceof Error ? err.message : "Remove from Meta failed." })
    } finally {
      setMetaSharing((prev) => { const next = { ...prev }; delete next[p.id]; return next })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Properties</h1>
          <p className="mt-1 text-sm text-muted">{total} total properties{showBin ? " in recycle bin (auto-removed after 3 days)" : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setShowBin(!showBin); setSelectedIds([]); setPage(1) }}
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-card transition-all"
          >
            {showBin ? "Show active" : "Recycle bin"}
          </button>
          <ExportButton exportPath="/api/admin/exports/properties" filename="properties.csv" />
        </div>
        <ListFreshness
          lastUpdated={lastUpdated}
          refreshing={loading}
          onRefresh={() => { void fetchProperties() }}
          onClearCache={() => { clearApiCache(); void fetchProperties() }}
        />
      </div>

      {metaResult && (
        <div
          className={cn(
            "flex items-start gap-2 rounded-xl border px-4 py-3 text-sm",
            metaResult.ok
              ? "border-green-200 bg-green-50 text-green-800"
              : "border-red-200 bg-red-50 text-red-700"
          )}
        >
          <span>{metaResult.message}</span>
          <button
            onClick={() => setMetaResult(null)}
            className="ml-auto shrink-0 text-xs font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {queueJobs && queueJobs.length > 0 && (() => {
        const queuedJobs = queueJobs.filter((j) => j.status === "QUEUED")
        const postingJobs = queueJobs.filter((j) => j.status === "POSTING")
        const doneJobs = queueJobs.filter((j) => j.status === "DONE")
        const partialJobs = queueJobs.filter((j) => j.status === "PARTIAL")
        const failedJobs = queueJobs.filter((j) => j.status === "FAILED")
        const totalJobs = queueJobs.length
        const finishedCount = doneJobs.length + partialJobs.length + failedJobs.length
        const running = postingJobs.length > 0 || queuedJobs.length > 0
        const problems = [...partialJobs, ...failedJobs]
        const current = postingJobs[0]
        return (
          <div
            className={cn(
              "rounded-xl border px-4 py-3 text-sm",
              running
                ? "border-blue-200 bg-blue-50 text-blue-900"
                : problems.length > 0
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-green-200 bg-green-50 text-green-800"
            )}
          >
            <div className="flex items-start gap-2">
              <span className="font-medium">
                {running
                  ? `Sharing to social: ${finishedCount} of ${totalJobs} finished.`
                  : `Sharing finished: ${doneJobs.length} done${problems.length ? `, ${problems.length} with a problem` : ", no failures"}.`}
              </span>
              <button
                onClick={() => { setShareWatchStart(null); setQueueJobs(null) }}
                className="ml-auto shrink-0 text-xs font-medium underline"
              >
                Close
              </button>
            </div>
            {running && (
              <p className="mt-1">
                Posting now: {postingJobs.length}. Waiting: {queuedJobs.length}. Failed: {failedJobs.length}.
                {current ? ` Current listing: "${current.propertyTitle}".` : ""}
                {" "}This page updates every 5 seconds.
              </p>
            )}
            {problems.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs">
                {problems.map((j) => (
                  <li key={j.id}>
                    <span className="font-medium">{j.propertyTitle}:</span> {j.message || (j.status === "PARTIAL" ? "Partly posted" : "Failed")}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })()}

      {metaHealth && (metaHealth.warning || !metaHealth.ok) && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{metaHealth.warning || "Facebook/Instagram posting has a connection problem."}</span>
        </div>
      )}

      {metaHealth && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>Social connections:</span>
          <button
            type="button"
            onClick={() => { void connectSocial("/api/admin/social/meta/connect") }}
            className="rounded-lg border border-border bg-card px-2.5 py-1.5 font-medium text-foreground hover:bg-gray-50 transition-colors"
          >
            Reconnect Facebook / Instagram
          </button>
          {!metaHealth.tiktokConnected && (
            <button
              type="button"
              onClick={() => { void connectSocial("/api/admin/tiktok/connect") }}
              className="rounded-lg border border-border bg-card px-2.5 py-1.5 font-medium text-foreground hover:bg-gray-50 transition-colors"
            >
              Connect TikTok
            </button>
          )}
        </div>
      )}

      {/* Purpose Tabs with Counts */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1">
        {purposeTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => handleTabChange(tab.key)}
            className={cn(
              "touch-target flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all border border-border",
              activeTab === tab.key
                ? "bg-accent text-white border-accent shadow-sm"
                : "text-muted hover:text-foreground hover:border-primary/30"
            )}
          >
            <span>{tab.label}</span>
            {tabCounts[tab.key] !== undefined && (
              <span className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                activeTab === tab.key ? "bg-white/20 text-white" : "bg-muted/10 text-muted"
              )}>
                {tabCounts[tab.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-border bg-card shadow-sm">
        <PropertyFilters
          typeFilter={typeFilter}
          purposeFilter={purposeFilter}
          searchInput={searchInput}
          onTypeChange={(t) => { setTypeFilter(t); setPage(1); syncTab(t, purposeFilter) }}
          onPurposeChange={(p) => { setPurposeFilter(p); setPage(1); syncTab(typeFilter, p) }}
          onSearchInputChange={setSearchInput}
          onSearch={handleSearch}
          onClearSearch={() => { setSearchInput(""); setSearch(""); setPage(1) }}
        />

        {error && (
          <div className="flex items-center gap-2.5 border-b border-border px-4 py-3 text-sm text-red-700 border-b-red-100 bg-error-50">
            <AlertCircle size={16} />
            {error}
            <button
              onClick={fetchProperties}
              className="ml-auto rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 transition-colors hover:bg-red-200"
            >
              Retry
            </button>
          </div>
        )}

        <AdminDataGrid
          data={properties}
          columns={propertyColumns as any}
          totalCount={total}
          page={page}
          pageSize={limit}
          onPageChange={setPage}
          enableSelection
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          loading={loading}
          emptyMessage="No properties found"
          showSearch={false}
          actions={({ row }) => {
            const p = row.original
            return (
              <>
                <button
                  onClick={() => openPropertyDetail(p)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left text-foreground hover:bg-gray-50 transition-colors"
                >
                  <Eye size={13} className="shrink-0" />
                  View
                </button>
                <Separator orient="vertical" className="my-1.5" />
                <a
                  href={`${process.env.NEXT_PUBLIC_SITE_URL || "https://allpropertylink.com"}/properties/${encodeURIComponent((p.city || "kenya").toLowerCase())}/${p.slug}`}
                  target="_blank" rel="noopener noreferrer"
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left text-primary hover:bg-primary/5 transition-colors"
                >
                  <Globe size={13} className="shrink-0" />
                  Site
                </a>
                <Separator orient="vertical" className="my-1.5" />
                <button
                  onClick={() => openShareDialog(p)}
                  disabled={metaSharing[p.id]}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left text-foreground hover:bg-primary/5 transition-colors disabled:opacity-50"
                >
                  <ExternalLink size={13} className="shrink-0" />
                  {metaSharing[p.id]
                    ? "Sharing…"
                    : (() => {
                        const posted = new Set((p.metaPosts ?? []).map((m) => m.platform))
                        const missing = ["FACEBOOK", "INSTAGRAM"].filter((pl) => !posted.has(pl))
                        if (posted.size === 0) return "Share to Meta"
                        if (missing.length === 0) return "Re-share to Meta"
                        return `Share to ${missing.map((pl) => (pl === "FACEBOOK" ? "Facebook" : "Instagram")).join(" + ")}`
                      })()}
                </button>
                {(p.metaPosts?.length ?? 0) > 0 && (
                  <button
                    onClick={() => { void removeFromMeta(p) }}
                    disabled={metaSharing[p.id]}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left text-red-700 hover:bg-red-50 transition-colors disabled:opacity-50"
                  >
                    <AlertCircle size={13} className="shrink-0" />
                    Remove from Meta
                  </button>
                )}
              </>
            )
          }}
        />

        {totalPages > 1 && (
          <div className="mt-4 flex justify-end">
            {/* Pagination handled inside AdminDataGrid footer */}
          </div>
        )}

        <BulkActionsBar
          selectedIds={selectedIds}
          onClear={() => setSelectedIds([])}
          actions={showBin ? [
            { label: "Restore", action: "restore", requiresConfirmation: true },
            { label: "Purge forever", action: "purge", variant: "destructive", requiresConfirmation: true },
          ] : [
            { label: "Delete", action: "delete", variant: "destructive", requiresConfirmation: true },
            { label: "Approve", action: "approve", requiresConfirmation: true },
            { label: "Reject", action: "reject", variant: "destructive", requiresConfirmation: true },
            { label: "Share to Meta", action: "share-meta", requiresConfirmation: true },
            { label: "Publish", action: "publish" },
            { label: "Unpublish", action: "unpublish" },
          ]}
          onAction={async (action) => {
            setLoading(true)
            try {
              const { data, error } = await api.post<{ success: boolean; message?: string }>(
                "/api/admin/properties/bulk",
                action === "purge" ? { ids: selectedIds, action, confirmAll: true } : { ids: selectedIds, action }
              )
              if (error) throw new Error(error)
              if (action === "share-meta") {
                setMetaResult({ ok: true, message: `${data?.message || "Listings queued for sharing."} Progress shows below.` })
                setQueueJobs(null)
                setShareWatchStart(Date.now())
              }
              setSelectedIds([])
              await fetchProperties()
            } catch (err: unknown) {
              setError(err instanceof Error ? err.message : "Bulk action failed")
            } finally {
              setLoading(false)
            }
          }}
          loading={loading}
        />
      </div>

      {shareTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-foreground">Share to social</h3>
            <p className="mt-1 truncate text-sm text-muted" title={shareTarget.title}>{shareTarget.title}</p>
            <div className="mt-4 space-y-2">
              {([
                { id: "FACEBOOK", label: "Facebook Page" },
                { id: "INSTAGRAM", label: "Instagram" },
                { id: "TIKTOK", label: metaHealth?.tiktokConnected ? "TikTok" : "TikTok (not connected)" },
              ] as const).map((opt) => {
                const checked = sharePlatforms.includes(opt.id)
                const disabled = opt.id === "TIKTOK" && !metaHealth?.tiktokConnected
                return (
                  <label key={opt.id} className={cn("flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm", disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer")}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled}
                      onChange={(e) => {
                        setSharePlatforms((prev) =>
                          e.target.checked ? Array.from(new Set([...prev, opt.id])) : prev.filter((x) => x !== opt.id)
                        )
                      }}
                    />
                    {opt.label}
                  </label>
                )
              })}
            </div>
            <div className="mt-4">
              <label className="block text-xs font-medium text-muted">
                Caption (optional — leave empty to use the automatic listing caption)
                <textarea
                  value={shareCaption}
                  onChange={(e) => setShareCaption(e.target.value)}
                  rows={3}
                  maxLength={4000}
                  placeholder="Write a caption, or use the template or AI draft."
                  className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
                />
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => fillListingTemplate(shareTarget)}
                  className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-gray-50"
                >
                  Use template
                </button>
                <button
                  type="button"
                  onClick={() => { void draftListingCaption(shareTarget, sharePlatforms) }}
                  disabled={shareDrafting}
                  className="rounded-lg border border-primary/40 bg-primary/5 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/10 disabled:opacity-50"
                >
                  {shareDrafting ? "Writing…" : "AI draft"}
                </button>
              </div>
            </div>
            <div className="mt-3">
              <label className="block text-xs font-medium text-muted">
                Schedule (optional — leave empty to post now)
                <input
                  type="datetime-local"
                  value={shareWhen}
                  onChange={(e) => setShareWhen(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShareTarget(null)}
                className="rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium text-foreground hover:bg-background transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!!metaSharing[shareTarget.id]}
                onClick={() => { void shareToMeta(shareTarget, sharePlatforms) }}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50"
              >
                {metaSharing[shareTarget.id] ? "Queuing…" : shareWhen ? "Schedule share" : "Queue share"}
              </button>
            </div>
          </div>
        </div>
      )}

      <PropertyModal
        property={selectedProperty}
        open={selectedProperty !== null}
        onClose={() => { setSelectedProperty(null) }}
      />
    </div>
  )
}
