"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { X, AlertCircle, CheckCircle, Clock, Eye } from "@/components/ui/icons"
import { BulkActionsBar } from "@/components/BulkActionsBar"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
import type { Dispute } from "./types"

const fmt = (n: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", minimumFractionDigits: 0 }).format(n)

const statuses = ["", "PENDING", "UNDER_REVIEW", "RESOLVED", "REJECTED"]
const statusLabels: Record<string, string> = { "": "All", PENDING: "Pending", UNDER_REVIEW: "Under Review", RESOLVED: "Resolved", REJECTED: "Rejected" }
const statusColors: Record<string, string> = {
  PENDING: "bg-warning-50 text-warning-500 ring-warning-200",
  UNDER_REVIEW: "bg-blue-50 text-blue-600 ring-blue-200",
  RESOLVED: "bg-success/10 text-success-700 ring-success/20",
  REJECTED: "bg-error/10 text-error-500 ring-error/20",
}

const disputeColumns: ColumnDef<Dispute, any>[] = [
  {
    accessorKey: "aplAgent",
    id: "aplAgent",
    header: "APL Representative",
    cell: ({ row }: { row: Row<Dispute> }) => {
      const d = row.original
      return (
        <div>
          <p className="font-medium text-foreground">{d.aplAgent.fullName}</p>
          <p className="text-xs text-muted">{d.aplAgent.agentCode}</p>
        </div>
      )
    },
    size: 140,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "title",
    id: "title",
    header: "Title",
    cell: ({ row }: { row: Row<Dispute> }) => (
      <span className="text-foreground">{row.original.title}</span>
    ),
    size: 160,
    enableSorting: true,
    enableHiding: false,
  },
  {
    accessorKey: "amount",
    id: "amount",
    header: "Amount",
    cell: ({ row }: { row: Row<Dispute> }) => (
      <span className="font-medium text-foreground">{fmt(row.original.amount)}</span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "text-right" },
  },
  {
    accessorKey: "status",
    id: "status",
    header: "Status",
    cell: ({ row }: { row: Row<Dispute> }) => (
      <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", statusColors[row.original.status])}>
        {statusLabels[row.original.status]}
      </span>
    ),
    size: 100,
    enableSorting: true,
    enableHiding: true,
    meta: { cellClassName: "text-center" },
  },
  {
    accessorKey: "createdAt",
    id: "createdAt",
    header: "Date",
    cell: ({ row }: { row: Row<Dispute> }) => (
      <span className="text-muted">{new Date(row.original.createdAt).toLocaleDateString()}</span>
    ),
    size: 120,
    enableSorting: true,
    enableHiding: true,
  },
]

export default function AdminDisputesPage() {
  const [disputes, setDisputes] = useState<Dispute[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [statusFilter, setStatusFilter] = useState("")

  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null)
  const [resolutionText, setResolutionText] = useState("")
  const [updateLoading, setUpdateLoading] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const fetchDisputes = useCallback(async () => {
    setError("")
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: "20" })
    if (statusFilter) params.set("status", statusFilter)
    const { data, error } = await api.get<{ disputes: Dispute[]; total: number; totalPages: number }>(`/api/admin/disputes?${params}`)
    if (data) {
      setDisputes(data.disputes)
      setTotal(data.total)
      setTotalPages(data.totalPages)
    } else {
      setError(error || "Failed to load")
    }
    setLoading(false)
  }, [page, statusFilter])

  useEffect(() => { void (async () => { await fetchDisputes() })() }, [fetchDisputes])

  function openDetail(dispute: Dispute) {
    setSelectedDispute(dispute)
    setResolutionText(dispute.resolution || "")
  }

  async function handleUpdateStatus(disputeId: string, newStatus: string) {
    const prevDisputes = disputes.map(d => ({ ...d }))
    const prevSelected = selectedDispute
    const prevResolution = resolutionText
    setDisputes(cur => cur.map(d => d.id === disputeId ? { ...d, status: newStatus, resolution: newStatus === "RESOLVED" || newStatus === "REJECTED" ? resolutionText : d.resolution } : d))
    setSelectedDispute(null)
    setUpdateLoading(true)
    const { error } = await api.patch(`/api/admin/disputes/${disputeId}`, {
      status: newStatus,
      resolution: newStatus === "RESOLVED" || newStatus === "REJECTED" ? resolutionText : undefined,
    })
    if (!error) {
      fetchDisputes()
    } else {
      setDisputes(prevDisputes)
      setSelectedDispute(prevSelected)
      setResolutionText(prevResolution)
    }
    setUpdateLoading(false)
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-bold text-foreground">Disputes</h1>
        <p className="mt-1 text-sm text-muted">{total} total dispute{total !== 1 ? "s" : ""}</p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {statuses.map((s) => (
          <button key={s} type="button" onClick={() => { setStatusFilter(s); setPage(1) }}
            className={cn("touch-target rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              statusFilter === s ? "bg-primary-600 text-white" : "bg-card text-muted hover:bg-accent/10"
            )}
          >{statusLabels[s]}</button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-border overflow-x-auto">
          <AdminDataGrid
            data={[]}
            columns={disputeColumns as any}
            totalCount={0}
            page={page}
            pageSize={20}
            onPageChange={setPage}
            enableSelection
            selectedIds={[]}
            onSelectionChange={() => {}}
            loading
            emptyMessage="Loading disputes..."
            showSearch={false}
          />
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-4 py-20">
          <AlertCircle size={24} className="text-error-500" />
          <p className="text-sm text-muted">{error}</p>
          <button type="button" onClick={fetchDisputes} className="touch-target rounded-lg bg-primary-600 px-5 py-2 text-sm font-medium text-white">Retry</button>
        </div>
      ) : disputes.length === 0 ? (
        <div className="py-20 text-center text-sm text-muted">No disputes found</div>
      ) : (
        <AdminDataGrid
          data={disputes}
          columns={disputeColumns as any}
          totalCount={total}
          page={page}
          pageSize={20}
          onPageChange={setPage}
          enableSelection
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          loading={loading}
          emptyMessage="No disputes found"
          showSearch={false}
          actions={({ row }) => {
            const d = row.original
            return (
              <button type="button" onClick={() => openDetail(d)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
              >
                <Eye size={13} />
                View
              </button>
            )
          }}
        />
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex justify-end">
          {/* Pagination handled inside AdminDataGrid footer */}
        </div>
      )}

      <BulkActionsBar
        selectedIds={selectedIds}
        onClear={() => setSelectedIds([])}
        actions={[
          { label: "Under Review", action: "under-review" },
          { label: "Resolve", action: "resolve", requiresConfirmation: true },
          { label: "Reject", action: "reject", variant: "destructive", requiresConfirmation: true },
        ]}
        onAction={async (action) => {
          setLoading(true)
          try {
            const { error } = await api.post("/api/admin/disputes/bulk", { ids: selectedIds, action })
            if (error) throw new Error(error)
            setSelectedIds([])
            await fetchDisputes()
          } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Bulk action failed")
          } finally {
            setLoading(false)
          }
        }}
        loading={loading}
      />

      {selectedDispute && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={() => setSelectedDispute(null)}>
          <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-6 shadow-xl max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 className="font-heading text-lg font-semibold text-foreground">{selectedDispute.title}</h3>
                <p className="text-sm text-muted">{selectedDispute.aplAgent.fullName} &middot; {selectedDispute.aplAgent.agentCode}</p>
              </div>
              <button type="button" onClick={() => setSelectedDispute(null)} className="touch-target text-muted hover:text-foreground"><X size={18} /></button>
            </div>

            <div className="mb-4">
              <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", statusColors[selectedDispute.status])}>
                {statusLabels[selectedDispute.status]}
              </span>
            </div>

            <div className="mb-4 rounded-lg bg-card p-3">
              <p className="text-xs text-muted">Disputed Amount</p>
              <p className="text-lg font-bold text-foreground">{fmt(selectedDispute.amount)}</p>
            </div>

            {selectedDispute.claim && (
              <div className="mb-4 rounded-lg bg-card p-3">
                <p className="text-xs text-muted">Related Claim</p>
                <p className="text-sm font-medium text-foreground">{selectedDispute.claim.property?.title || "N/A"}</p>
                <p className="text-xs text-muted">{fmt(selectedDispute.claim.amount)} &middot; {selectedDispute.claim.status}</p>
              </div>
            )}

            <div className="mb-4">
              <p className="text-xs text-muted mb-1">Description</p>
              <p className="text-sm text-foreground whitespace-pre-wrap">{selectedDispute.description}</p>
            </div>

            <div className="mb-4">
              <label htmlFor="resolution" className="block text-xs font-medium text-muted mb-1">Admin Notes / Resolution</label>
              <textarea id="resolution" rows={3} value={resolutionText} onChange={(e) => setResolutionText(e.target.value)}
                className="block w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent-300 focus:outline-none resize-y"
                placeholder="Add resolution notes or admin comments..."
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedDispute.status === "PENDING" && (
                <button type="button" onClick={() => handleUpdateStatus(selectedDispute.id, "UNDER_REVIEW")} disabled={updateLoading}
                  className="touch-target inline-flex items-center gap-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                ><Clock size={14} /> Mark Under Review</button>
              )}
              {selectedDispute.status !== "RESOLVED" && selectedDispute.status !== "REJECTED" && (
                <>
                  <button type="button" onClick={() => handleUpdateStatus(selectedDispute.id, "RESOLVED")} disabled={updateLoading || !resolutionText.trim()}
                    className="touch-target inline-flex items-center gap-1 rounded-lg bg-success-600 px-4 py-2 text-sm font-medium text-white hover:bg-success-700 disabled:opacity-50"
                  ><CheckCircle size={14} /> Resolve</button>
                  <button type="button" onClick={() => handleUpdateStatus(selectedDispute.id, "REJECTED")} disabled={updateLoading || !resolutionText.trim()}
                    className="touch-target inline-flex items-center gap-1 rounded-lg bg-error-500 px-4 py-2 text-sm font-medium text-white hover:bg-error-600 disabled:opacity-50"
                  ><X size={14} /> Reject</button>
                </>
              )}
            </div>

            {selectedDispute.resolution && (
              <div className="mt-4 rounded-lg border border-border bg-card p-3">
                <p className="text-xs text-muted mb-1">Resolution</p>
                <p className="text-sm text-foreground whitespace-pre-wrap">{selectedDispute.resolution}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
