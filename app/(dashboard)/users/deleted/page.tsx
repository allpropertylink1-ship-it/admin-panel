"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { Search, X, AlertCircle, Archive, Trash2, Loader2 } from "@/components/ui/icons"
import { PermissionGuard } from "@/components/PermissionGuard"
import { cn } from "@/lib/utils"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface DeletedUser {
  id: string
  firstName: string
  lastName: string
  email: string
  phone?: string | null
  deletedAt: string | null
}

interface UsersResponse {
  users: DeletedUser[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

const PURGE_WINDOW_DAYS = 30

const deletedUserColumns: ColumnDef<DeletedUser, any>[] = [
  {
    accessorKey: "name",
    id: "name",
    header: "Name",
    cell: ({ row }: { row: Row<DeletedUser> }) => {
      const u = row.original
      return (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-200 text-xs font-bold text-gray-500">
            {u.firstName?.[0] || "?"}{u.lastName?.[0] || "?"}
          </div>
          <span className="font-medium text-foreground">{u.firstName || "Deleted"} {u.lastName || "User"}</span>
        </div>
      )
    },
    size: 160,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "email",
    id: "email",
    header: "Email",
    cell: ({ row }: { row: Row<DeletedUser> }) => (
      <span className="text-muted text-xs">{row.original.email || "—"}</span>
    ),
    size: 180,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "deletedAt",
    id: "deletedAt",
    header: "Deleted At",
    cell: ({ row }: { row: Row<DeletedUser> }) => (
      <span className="whitespace-nowrap px-4 py-3 text-xs text-muted tabular-nums">
        {row.original.deletedAt ? new Date(row.original.deletedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
      </span>
    ),
    size: 140,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "daysUntilPurge",
    id: "daysUntilPurge",
    header: "Days Until Purge",
    cell: ({ row }: { row: Row<DeletedUser> }) => {
      const u = row.original
      const days = daysUntilPurge(u.deletedAt)
      const overdue = days === 0
      return (
        <span className={cn("font-medium", overdue ? "text-error" : "text-muted")}>
          {days} day{days !== 1 ? "s" : ""}
          {overdue && <span className="text-[10px] text-red-600 ml-1">(due now)</span>}
        </span>
      )
    },
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "text-center tabular-nums" },
  },
]

function daysUntilPurge(deletedAt: string | null): number {
  if (!deletedAt) return PURGE_WINDOW_DAYS
  const daysSince = (Date.now() - new Date(deletedAt).getTime()) / (1000 * 60 * 60 * 24)
  return Math.max(0, PURGE_WINDOW_DAYS - Math.floor(daysSince))
}

export default function DeletedUsersPage() {
  const [data, setData] = useState<UsersResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [searchValue, setSearchValue] = useState("")
  const [page, setPage] = useState(1)
  const [searchTimeout, setSearchTimeout] = useState<ReturnType<typeof setTimeout> | null>(null)
  const [purgeLoading, setPurgeLoading] = useState<string | null>(null)
  const [purgeConfirm, setPurgeConfirm] = useState<string | null>(null)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const p = new URLSearchParams()
      if (search) p.set("search", search)
      p.set("status", "DELETED")
      p.set("page", String(page))
      p.set("pageSize", "20")
      const { data: d, error } = await api.get<UsersResponse>(`/api/admin/users?${p}`)
      if (error || !d) throw new Error(error || "No data")
      setData(d)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }, [search, page])

  useEffect(() => { void (async () => { await fetchUsers() })() }, [fetchUsers])

  function handleSearch(v: string) {
    setSearchValue(v)
    if (searchTimeout) clearTimeout(searchTimeout)
    setSearchTimeout(setTimeout(() => { setSearch(v); setPage(1) }, 350))
  }

  async function handlePurge(userId: string) {
    setPurgeConfirm(null)
    setPurgeLoading(userId)
    try {
      const { error } = await api.post(`/api/admin/users/${userId}/purge`)
      if (error) throw new Error(error)
      await fetchUsers()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to purge account")
    } finally {
      setPurgeLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Deleted Accounts</h1>
          <p className="mt-1 text-sm text-muted">{data ? `${data.total} deleted account${data.total !== 1 ? "s" : ""}` : "Loading..."}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={searchValue}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 transition-all"
          />
          {searchValue && (
            <button onClick={() => { setSearchValue(""); setSearch(""); setPage(1) }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition-colors">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl bg-error-50 px-4 py-3 text-sm text-red-700 border border-red-100">
          <AlertCircle size={16} className="shrink-0" />
          {error}
          <button onClick={fetchUsers} className="ml-auto rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200">Retry</button>
        </div>
      )}

      <AdminDataGrid
        data={data?.users || []}
        columns={deletedUserColumns as any}
        totalCount={data?.total || 0}
        page={page}
        pageSize={data?.pageSize || 20}
        onPageChange={setPage}
        enableSelection={false}
        selectedIds={[]}
        onSelectionChange={() => {}}
        loading={loading}
        emptyMessage="No deleted accounts"
        showSearch={false}
        actions={({ row }) => {
          const u = row.original
          return (
            <>
              <PermissionGuard permission="users" action="write" redirect={false}>
                <button
                  onClick={() => setPurgeConfirm(u.id)}
                  disabled={purgeLoading === u.id}
                  className="flex w-full items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-error hover:bg-error-50 transition-colors disabled:opacity-50"
                >
                  {purgeLoading === u.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
                  Purge
                </button>
                {purgeConfirm === u.id && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setPurgeConfirm(null)}>
                    <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
                      <h3 className="text-base font-semibold text-foreground">Purge account?</h3>
                      <p className="mt-2 text-sm text-muted">This permanently removes {u.firstName} {u.lastName} and all associated data. Cannot be undone.</p>
                      <div className="mt-5 flex justify-end gap-3">
                        <button onClick={() => setPurgeConfirm(null)} className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-gray-50">Cancel</button>
                        <button onClick={() => handlePurge(u.id)} disabled={purgeLoading === u.id}
                          className="rounded-xl bg-error px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50">
                          {purgeLoading === u.id ? "Purging..." : "Purge"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </PermissionGuard>
            </>
          )
        }}
      />
    </div>
  )
}
