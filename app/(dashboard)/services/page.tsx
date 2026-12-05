"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { BulkActionsBar } from "@/components/BulkActionsBar"
import {
  AlertCircle, Download, Check, XCircle, Clock, Eye, Wrench,
} from "@/components/ui/icons"
import { ServiceFilters } from "./ServiceFilters"
import { ServiceModal } from "./ServiceModal"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
import type { ServiceListing, ServicesResponse } from "./types"

const MODERATION_BADGES: Record<string, string> = {
  APPROVED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  PENDING_REVIEW: "bg-amber-50 text-amber-700",
  DRAFT: "bg-gray-50 text-gray-600",
}

function formatPrice(price: number | null, currency: string) {
  if (price === null) return "\u2014"
  return new Intl.NumberFormat("en-KE", { style: "currency", currency, minimumFractionDigits: 0 }).format(price)
}

const serviceColumns: ColumnDef<ServiceListing, any>[] = [
  {
    accessorKey: "title",
    id: "title",
    header: "Title",
    cell: ({ row }: { row: Row<ServiceListing> }) => (
      <div className="max-w-xs">
        <p className="truncate text-sm font-medium text-foreground" title={row.original.title}>
          {row.original.title}
        </p>
      </div>
    ),
    size: 180,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "category",
    id: "category",
    header: "Category",
    cell: ({ row }: { row: Row<ServiceListing> }) => (
      <span className="text-sm text-muted">{row.original.category?.name ?? "—"}</span>
    ),
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "provider",
    id: "provider",
    header: "Provider",
    cell: ({ row }: { row: Row<ServiceListing> }) => {
      const u = row.original.user
      return (
        <span className="text-sm text-muted">
          {u ? `${u.firstName} ${u.lastName}` : "—"}
        </span>
      )
    },
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "price",
    id: "price",
    header: "Price",
    cell: ({ row }: { row: Row<ServiceListing> }) => (
      <span className="text-sm font-medium text-foreground">{formatPrice(row.original.price, row.original.currency)}</span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "text-right" },
  },
  {
    accessorKey: "city",
    id: "city",
    header: "City",
    cell: ({ row }: { row: Row<ServiceListing> }) => (
      <span className="text-sm text-muted">{row.original.city ?? "—"}</span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "moderationStatus",
    id: "moderationStatus",
    header: "Status",
    cell: ({ row }: { row: Row<ServiceListing> }) => (
      <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", MODERATION_BADGES[row.original.moderationStatus] || "")}>
        {row.original.moderationStatus}
      </span>
    ),
    size: 100,
    enableSorting: true,
    enableHiding: true,
  },
]

export default function ServicesPage() {
  const [services, setServices] = useState<ServiceListing[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [searchInput, setSearchInput] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [showBin, setShowBin] = useState(false)
  const [modLoading, setModLoading] = useState<string | null>(null)
  const [selectedService, setSelectedService] = useState<ServiceListing | null>(null)
  const limit = 20

  const fetchServices = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      if (search) params.set("search", search)
      if (statusFilter) params.set("moderationStatus", statusFilter)
      if (showBin) params.set("deleted", "1")
      params.set("page", String(page))
      params.set("limit", String(limit))
      const { data: result, error } = await api.get<ServicesResponse>(`/api/admin/services?${params}`)
      if (error || !result) throw new Error(error || "No data")
      setServices(result.services)
      setTotal(result.pagination.total)
      setTotalPages(result.pagination.totalPages)
    } catch {
      setError("Failed to load services.")
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, page, showBin])

  useEffect(() => { void (async () => { await fetchServices() })() }, [fetchServices])

  function handleSearch(e: React.FormEvent) { e.preventDefault(); setSearch(searchInput); setPage(1) }

  function openServiceDetail(svc: ServiceListing) {
    setSelectedService(svc)
  }

  function providerBadge(userTypes: string[] | null | undefined) {
    if (!userTypes || userTypes.length === 0) return null
    const isFundi = userTypes.includes("FUNDI")
    const isProvider = userTypes.includes("SERVICE_PROVIDER")
    if (isFundi && isProvider) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-purple/10 px-1.5 py-0.5 text-[10px] font-medium text-purple-700">
          Fundi & Provider
        </span>
      )
    }
    if (isFundi) {
      return (
        <span className="inline-flex items-center rounded-full bg-blue/10 px-1.5 py-0.5 text-[10px] font-medium text-blue-700">
          Fundi
        </span>
      )
    }
    if (isProvider) {
      return (
        <span className="inline-flex items-center rounded-full bg-green/10 px-1.5 py-0.5 text-[10px] font-medium text-green-700">
          Provider
        </span>
      )
    }
    return null
  }

  async function handleModerate(id: string, moderationStatus: string) {
    const prev = services.map(s => ({ ...s }))
    setServices(cur => cur.map(s => s.id === id ? { ...s, moderationStatus } : s))
    setModLoading(id)
    try {
      const { error } = await api.patch(`/api/admin/services/${id}/moderate`, { moderationStatus })
      if (error) throw new Error(error)
    } catch {
      setServices(prev)
      setError("Failed to update moderation status")
    } finally {
      setModLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Service Providers</h1>
          <p className="mt-1 text-sm text-muted">{total} total service listings{showBin ? " in recycle bin (auto-removed after 3 days)" : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setShowBin(!showBin); setSelectedIds([]); setPage(1) }}
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-card transition-all"
          >
            {showBin ? "Show active" : "Recycle bin"}
          </button>
          <button className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-card transition-all inline-flex items-center gap-2" disabled>
            <Download size={16} />
            Export
          </button>
        </div>
      </div>

      <ServiceFilters
        statusFilter={statusFilter}
        searchInput={searchInput}
        onStatusChange={(s) => { setStatusFilter(s); setPage(1) }}
        onSearchInputChange={setSearchInput}
        onSearch={handleSearch}
        onClearSearch={() => { setSearchInput(""); setSearch(""); setPage(1) }}
      />

      {error && (
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3 text-sm text-red-700 bg-error-50">
          <AlertCircle size={16} /> {error}
          <button onClick={fetchServices} className="ml-auto rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200">Retry</button>
        </div>
      )}

      <AdminDataGrid
        data={services}
        columns={serviceColumns as any}
        totalCount={total}
        page={page}
        pageSize={limit}
        onPageChange={setPage}
        enableSelection
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyMessage="No services found"
        showSearch={false}
        actions={({ row }) => {
          const s = row.original
          return (
            <>
              <button
                onClick={() => openServiceDetail(s)}
                className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
              >
                <Eye size={13} />
                View
              </button>
              <Separator orient="vertical" className="my-1.5" />
              <button
                onClick={() => handleModerate(s.id, s.moderationStatus === "APPROVED" ? "REJECTED" : "APPROVED")}
                disabled={modLoading === s.id}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors",
                  modLoading === s.id && "opacity-50",
                  s.moderationStatus === "APPROVED" ? "text-success hover:bg-success/10" : "text-warning hover:bg-warning/10"
                )}
              >
                {modLoading === s.id ? <Clock size={13} className="animate-spin" /> : <Check size={13} />}
                {s.moderationStatus === "APPROVED" ? "Reject" : "Approve"}
              </button>
            </>
          )
        }}
      />

      <BulkActionsBar
        selectedIds={selectedIds}
        onClear={() => setSelectedIds([])}
        actions={[]}
        onAction={async () => {}}
        loading={false}
      />

      <ServiceModal
        service={selectedService}
        open={selectedService !== null}
        onClose={() => { setSelectedService(null) }}
      />
    </div>
  )
}
