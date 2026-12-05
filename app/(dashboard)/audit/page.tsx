"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import {
  Filter, RefreshCw,
  AlertCircle, ClipboardList,
} from "@/components/ui/icons"
import { ExportButton } from "@/components/shared/ExportButton"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface AuditEntry {
  id: string
  action: string
  entityType: string
  entityId: string | null
  userId: string | null
  ipAddress: string | null
  createdAt: string
  user: { firstName: string; lastName: string; email: string | null } | null
}

interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

interface AuditResponse {
  logs: AuditEntry[]
  pagination: PaginationMeta
  actions: string[]
}

const ACTION_OPTIONS = [
  { label: "All", value: "" },
  { label: "CREATE", value: "CREATE" },
  { label: "UPDATE", value: "UPDATE" },
  { label: "DELETE", value: "DELETE" },
  { label: "LOGIN", value: "LOGIN" },
  { label: "LOGOUT", value: "LOGOUT" },
  { label: "SUSPEND", value: "SUSPEND" },
  { label: "ACTIVATE", value: "ACTIVATE" },
  { label: "APPROVE", value: "APPROVE" },
  { label: "REJECT", value: "REJECT" },
  { label: "CONTACT REVEAL", value: "SERVICE_CONTACT_REVEAL" },
]

const actionColor: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700",
  UPDATE: "bg-blue-50 text-blue-700",
  DELETE: "bg-red-50 text-red-700",
  LOGIN: "bg-cyan-50 text-cyan-700",
  LOGOUT: "bg-gray-100 text-gray-600",
  SUSPEND: "bg-orange-50 text-orange-700",
  ACTIVATE: "bg-emerald-50 text-emerald-700",
  APPROVE: "bg-green-50 text-green-700",
  REJECT: "bg-red-50 text-red-700",
  SERVICE_CONTACT_REVEAL: "bg-violet-50 text-violet-700",
}

const auditColumns: ColumnDef<AuditEntry, any>[] = [
  {
    accessorKey: "action",
    id: "action",
    header: "Action",
    cell: ({ row }: { row: Row<AuditEntry> }) => (
      <span className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        actionColor[row.original.action] || "bg-gray-100 text-gray-600"
      )}>
        {row.original.action}
      </span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: false,
    meta: { cellClassName: "whitespace-nowrap" },
  },
  {
    accessorKey: "entityType",
    id: "entityType",
    header: "Entity Type",
    cell: ({ row }: { row: Row<AuditEntry> }) => (
      <span className="whitespace-nowrap font-medium text-foreground">
        {row.original.entityType}
      </span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "whitespace-nowrap" },
  },
  {
    accessorKey: "entityId",
    id: "entityId",
    header: "Entity ID",
    cell: ({ row }: { row: Row<AuditEntry> }) => (
      <span className="max-w-[160px] truncate font-mono text-xs text-muted" title={row.original.entityId ?? ""}>
        {row.original.entityId ?? "\u2014"}
      </span>
    ),
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "user",
    id: "user",
    header: "User",
    cell: ({ row }: { row: Row<AuditEntry> }) => {
      const e = row.original
      return (
        <span className="whitespace-nowrap text-foreground">
          {e.user
            ? <><span>{`${e.user.firstName} ${e.user.lastName}`}</span>{e.userId && (
              <span className="block font-mono text-[11px] text-muted" title={e.userId}>{e.userId.slice(0, 8)}&hellip;</span>
            )}</>
            : e.userId
              ? <span className="font-mono text-xs text-muted" title={e.userId}>{e.userId.slice(0, 8)}&hellip;</span>
              : <span className="text-muted italic">System</span>}
        </span>
      )
    },
    size: 140,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "ipAddress",
    id: "ipAddress",
    header: "IP Address",
    cell: ({ row }: { row: Row<AuditEntry> }) => (
      <span className="whitespace-nowrap text-muted text-xs">{row.original.ipAddress ?? "—"}</span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "whitespace-nowrap" },
  },
  {
    accessorKey: "createdAt",
    id: "createdAt",
    header: "Date",
    cell: ({ row }: { row: Row<AuditEntry> }) => (
      <span className="whitespace-nowrap text-muted text-xs">
        {new Date(row.original.createdAt).toLocaleDateString()}
      </span>
    ),
    size: 120,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "whitespace-nowrap" },
  },
]

export default function AuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [meta, setMeta] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [actionFilter, setActionFilter] = useState("")
  const [page, setPage] = useState(1)

  const fetchAudit = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("limit", "20")
      if (actionFilter) params.set("action", actionFilter)
      const { data, error } = await api.get<AuditResponse>(`/api/admin/audit?${params}`)
      if (error) throw new Error(error)
      if (!data) { setEntries([]); return }
      setEntries(data.logs ?? [])
      setMeta(data.pagination)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load audit log")
      setEntries([])
    } finally {
      setLoading(false)
    }
  }, [actionFilter, page])

  useEffect(() => { void (async () => { await fetchAudit() })() }, [fetchAudit])

  function goToPage(p: number) {
    if (p < 1 || p > meta.totalPages) return
    setPage(p)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold font-heading text-foreground">Audit Log</h1>
          <p className="mt-1 text-sm text-muted">Track all actions performed across the platform.</p>
        </div>
        <div className="flex items-center gap-3">
          <ExportButton
            exportPath={() => `/api/admin/exports/audit${actionFilter ? `?action=${actionFilter}` : ""}`}
            filename={actionFilter ? `audit-${actionFilter.toLowerCase()}.csv` : "audit.csv"}
            className="px-4 py-2"
          />
          <button
            onClick={() => { setPage(1); fetchAudit() }}
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-all hover:bg-gray-50"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Filter size={16} className="shrink-0 text-muted" />
            <div className="flex items-center gap-1 rounded-xl border border-border bg-card p-1 flex-wrap">
              {ACTION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => { setActionFilter(opt.value); setPage(1) }}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                    actionFilter === opt.value
                      ? "bg-primary text-white shadow-sm"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <AdminDataGrid
          data={entries}
          columns={auditColumns as any}
          totalCount={meta.total}
          page={page}
          pageSize={meta.limit}
          onPageChange={setPage}
          enableSelection={false}
          selectedIds={[]}
          onSelectionChange={() => {}}
          loading={loading}
          emptyMessage="No audit entries found"
          showSearch={false}
        />
      </div>
    </div>
  )
}
