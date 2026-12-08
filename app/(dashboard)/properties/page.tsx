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

import type { Property, PropertiesResponse } from "./types"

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
      const post = row.original.metaPosts?.[0]
      if (!post) return <span className="text-xs text-muted">—</span>
      const label = post.platform === "FACEBOOK" ? "Facebook" : post.platform === "INSTAGRAM" ? "Instagram" : post.platform
      if (!post.postUrl) return <span className="text-xs font-medium text-green-700">Posted</span>
      return (
        <a
          href={post.postUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-green-700 hover:underline"
          title={`Posted to ${label}`}
        >
          Posted
          <ExternalLink size={10} className="shrink-0" />
        </a>
      )
    },
    size: 90,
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

  async function shareToMeta(p: Property) {
    const alreadyShared = (p.metaPosts?.length ?? 0) > 0
    setMetaSharing((prev) => ({ ...prev, [p.id]: true }))
    setMetaResult(null)
    try {
      const { data, error } = await api.post<{ success: boolean; message?: string }>(
        `/api/admin/properties/${p.id}/share-meta`,
        alreadyShared ? { force: true } : undefined
      )
      if (error) throw new Error(error)
      setMetaResult({
        ok: true,
        message: data?.message || `"${p.title}" shared to Meta.`,
      })
      await fetchProperties()
    } catch (err: unknown) {
      setMetaResult({ ok: false, message: err instanceof Error ? err.message : "Share to Meta failed." })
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
                  onClick={() => { void shareToMeta(p) }}
                  disabled={metaSharing[p.id]}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left text-foreground hover:bg-primary/5 transition-colors disabled:opacity-50"
                >
                  <ExternalLink size={13} className="shrink-0" />
                  {metaSharing[p.id]
                    ? "Sharing…"
                    : (p.metaPosts?.length ?? 0) > 0
                      ? "Re-share to Meta"
                      : "Share to Meta"}
                </button>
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
            { label: "Publish", action: "publish" },
            { label: "Unpublish", action: "unpublish" },
          ]}
          onAction={async (action) => {
            setLoading(true)
            try {
              const { error } = await api.post("/api/admin/properties/bulk", action === "purge" ? { ids: selectedIds, action, confirmAll: true } : { ids: selectedIds, action })
              if (error) throw new Error(error)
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

      <PropertyModal
        property={selectedProperty}
        open={selectedProperty !== null}
        onClose={() => { setSelectedProperty(null) }}
      />
    </div>
  )
}
