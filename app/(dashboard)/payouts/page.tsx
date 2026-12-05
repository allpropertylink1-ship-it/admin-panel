"use client"

import { useState, useEffect, useCallback } from "react"
import Link from "next/link"
import { api } from "@/lib/api-client"
import { Loader2, AlertCircle, CheckCircle, Banknote, Receipt } from "@/components/ui/icons"
import { ExportButton } from "@/components/shared/ExportButton"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface PayoutClaim {
  id: string
  amount: number
  currency: string
  paidAt: string | null
  createdAt: string
  referredUser: { id: string; firstName: string; lastName: string; phone: string | null } | null
  claimType: string
  aplAgent: { fullName: string; agentCode: string }
}

const fmt = (n: number) => new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", minimumFractionDigits: 0 }).format(n)

const payoutColumns: ColumnDef<PayoutClaim, any>[] = [
  {
    accessorKey: "aplAgent",
    id: "aplAgent",
    header: "APL Rep",
    cell: ({ row }: { row: Row<PayoutClaim> }) => {
      const c = row.original
      return (
        <div>
          <div className="text-sm font-medium text-text-primary">{c.aplAgent.fullName}</div>
          <div className="text-xs text-muted">{c.aplAgent.agentCode}</div>
        </div>
      )
    },
    size: 140,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "referredUser",
    id: "referredUser",
    header: "Property",
    cell: ({ row }: { row: Row<PayoutClaim> }) => (
      <span className="text-text-primary">{row.original.referredUser ? `${row.original.referredUser.firstName} ${row.original.referredUser.lastName}` : "-"}</span>
    ),
    size: 140,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "amount",
    id: "amount",
    header: "Amount",
    cell: ({ row }: { row: Row<PayoutClaim> }) => (
      <span className="font-medium text-text-primary">{fmt(Number(row.original.amount))}</span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "text-right" },
  },
  {
    accessorKey: "paidAt",
    id: "paidAt",
    header: "Paid On",
    cell: ({ row }: { row: Row<PayoutClaim> }) => (
      <span className="text-text-secondary">{row.original.paidAt ? new Date(row.original.paidAt).toLocaleDateString() : "-"}</span>
    ),
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "status",
    id: "status",
    header: "Status",
    cell: () => (
      <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-0.5 text-xs font-medium text-success-700">
        <CheckCircle size={12} /> Paid
      </span>
    ),
    size: 80,
    enableSorting: false,
    enableHiding: false,
    meta: { cellClassName: "text-center" },
  },
]

export default function AdminPayoutsPage() {
  const [claims, setClaims] = useState<PayoutClaim[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  const fetchPayouts = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: "20", status: "PAID" })
    const { data, error } = await api.get<{ claims: PayoutClaim[]; total: number; totalPages: number }>(`/api/admin/claims?${params}`)
    if (data) {
      setClaims(data.claims)
      setTotal(data.total)
      setTotalPages(data.totalPages)
    } else {
      setError(error || "Failed to load")
    }
    setLoading(false)
  }, [page])

  useEffect(() => { void (async () => { await fetchPayouts() })() }, [fetchPayouts])

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/10">
            <Banknote size={20} className="text-success" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold text-text-primary">Payouts</h1>
            <p className="mt-1 text-sm text-text-secondary">Paid (approved) payment claims · {total} total</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/claims"
            className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-all hover:bg-card"
          >
            <Receipt size={16} />
            Claims
          </Link>
          <ExportButton exportPath="/api/admin/exports/claims?status=PAID" filename="payouts.csv" />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20"><Loader2 size={24} className="animate-spin text-muted" /></div>
      ) : error ? (
        <div className="flex flex-col items-center gap-4 py-20">
          <AlertCircle size={24} className="text-error-500" />
          <p className="text-sm text-text-secondary">{error}</p>
          <button type="button" onClick={fetchPayouts} className="touch-target rounded-lg bg-primary-600 px-5 py-2 text-sm font-medium text-white">Retry</button>
        </div>
      ) : (
        <AdminDataGrid
          data={claims}
          columns={payoutColumns as any}
          totalCount={total}
          page={page}
          pageSize={20}
          onPageChange={setPage}
          enableSelection={false}
          selectedIds={[]}
          onSelectionChange={() => {}}
          loading={loading}
          emptyMessage="No payouts yet. Approved claims will appear here."
          showSearch={false}
        />
      )}
    </div>
  )
}
