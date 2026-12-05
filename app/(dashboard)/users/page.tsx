"use client"

import { useState, useEffect, useCallback } from "react"
import { api, clearApiCache } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { BulkActionsBar } from "@/components/BulkActionsBar"
import {
  Shield, ShieldOff, Trash2,
  AlertCircle, Eye, UserPlus, Loader2,
} from "@/components/ui/icons"
import { ExportButton } from "@/components/shared/ExportButton"
import { ListFreshness } from "@/components/shared/ListFreshness"
import { PermissionGuard } from "@/components/PermissionGuard"
import { UserFilters } from "./UserFilters"
import { UserModal } from "./UserModal"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
import type { User, UsersResponse } from "./types"

const badge: Record<string, string> = {
  APPROVED: "bg-emerald-50 text-emerald-700",
  ACTIVE: "bg-emerald-50 text-emerald-700",
  PENDING_APPROVAL: "bg-amber-50 text-amber-700",
  PENDING: "bg-amber-50 text-amber-700",
  SUSPENDED: "bg-red-50 text-red-700",
  VERIFIED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-red-50 text-red-700",
  NONE: "bg-gray-50 text-gray-600",
  ADMIN: "bg-red-50 text-red-700",
  AGENT: "bg-blue-50 text-blue-700",
  APPLICANT: "bg-gray-50 text-gray-600",
}

const userTypeTabs = [
  { key: "ALL", label: "All Types", userType: "" },
  { key: "PROPERTY_OWNER", label: "Property Owners", userType: "PROPERTY_OWNER" },
  { key: "AGENT", label: "Agents", userType: "AGENT" },
  { key: "FUNDI", label: "Fundis", userType: "FUNDI" },
  { key: "SERVICE_PROVIDER", label: "Service Providers", userType: "SERVICE_PROVIDER" },
  { key: "CUSTOMER", label: "Customers", userType: "CUSTOMER" },
] as const

const statusFilterMap: Record<string, string> = { "All": "", "Active": "ACTIVE", "Pending": "PENDING_APPROVAL", "Suspended": "SUSPENDED" }

const userColumns: ColumnDef<User, any>[] = [
  {
    accessorKey: "name",
    id: "name",
    header: "Name",
    cell: ({ row }: { row: Row<User> }) => {
      const u = row.original
      return (
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/10 to-primary/5 text-xs font-bold text-primary">
            {u.firstName[0]}{u.lastName[0]}
          </div>
          <div className="min-w-0">
            <span className="block font-medium text-foreground">
              {u.firstName} {u.lastName}
            </span>
            {(u.referredByAgentCode || u.aplAgent?.agentCode) && (
              <span className="block text-[11px] text-muted">
                Ref: {u.referredByAgentCode || u.aplAgent?.agentCode}
              </span>
            )}
          </div>
        </div>
      )
    },
    size: 200,
    enableSorting: true,
    enableHiding: false,
  },
  {
    accessorKey: "email",
    id: "email",
    header: "Email",
    cell: ({ row }: { row: Row<User> }) => (
      <span className="text-muted text-xs">{row.original.email}</span>
    ),
    size: 180,
    enableSorting: true,
    enableHiding: true,
  },
  {
    accessorKey: "userTypes",
    id: "userTypes",
    header: "Type",
    cell: ({ row }: { row: Row<User> }) => {
      const u = row.original
      return (
        <span className="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium bg-primary/5 text-primary">
          {(u.userTypes?.join(", ") || u.primaryUserType || "—")}
        </span>
      )
    },
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "accountStatus",
    id: "accountStatus",
    header: "Status",
    cell: ({ row }: { row: Row<User> }) => {
      const u = row.original
      const status = u.accountStatus === "PENDING_APPROVAL" ? "PENDING" : u.accountStatus
      const statusLabel = u.accountStatus === "PENDING_APPROVAL" ? "Pending" : u.accountStatus
      return (
        <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", badge[status] || "")}>
          {statusLabel}
        </span>
      )
    },
    size: 100,
    enableSorting: true,
    enableHiding: true,
  },
  {
    accessorKey: "kycStatus",
    id: "kycStatus",
    header: "KYC",
    cell: ({ row }: { row: Row<User> }) => (
      <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-medium", badge[row.original.kycStatus] || "")}>
        {row.original.kycStatus}
      </span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "createdAt",
    id: "createdAt",
    header: "Joined",
    cell: ({ row }: { row: Row<User> }) => (
      <span className="whitespace-nowrap text-xs text-muted tabular-nums">
        {new Date(row.original.createdAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}
      </span>
    ),
    size: 120,
    enableSorting: true,
    enableHiding: true,
  },
]

export default function UsersPage() {
  const [data, setData] = useState<UsersResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [searchValue, setSearchValue] = useState("")
  const [activeFilter, setActiveFilter] = useState("All")
  const [userTypeFilter, setUserTypeFilter] = useState("")
  const [activeUserTypeTab, setActiveUserTypeTab] = useState<typeof userTypeTabs[number]["key"]>("ALL")
  const [userTypeTabCounts, setUserTypeTabCounts] = useState<Record<string, number>>({})
  const [page, setPage] = useState(1)
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [searchTimeout, setSearchTimeout] = useState<ReturnType<typeof setTimeout> | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [lastUpdated, setLastUpdated] = useState<number | null>(null)

  const fetchUserTypeTabCounts = useCallback(async () => {
    try {
      const counts: Record<string, number> = {}
      await Promise.all(
        userTypeTabs.map(async (tab) => {
          const params = new URLSearchParams()
          params.set("pageSize", "1")
          if (tab.userType) params.set("userType", tab.userType)
          const { data } = await api.get<UsersResponse>(`/api/admin/users?${params}`)
          counts[tab.key] = data?.total || 0
        })
      )
      setUserTypeTabCounts(counts)
    } catch {
      // ignore count errors
    }
  }, [])

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const p = new URLSearchParams()
      if (search) p.set("search", search)
      if (activeFilter !== "All") p.set("status", statusFilterMap[activeFilter])
      if (userTypeFilter) p.set("userType", userTypeFilter)
      p.set("page", String(page))
      p.set("pageSize", "20")
      const { data: d, error } = await api.get<UsersResponse>(`/api/admin/users?${p}`)
      if (error || !d) throw new Error(error || "No data")
      setData(d)
      setLastUpdated(Date.now())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }, [search, activeFilter, userTypeFilter, page])

  useEffect(() => { void (async () => { await fetchUsers() })() }, [fetchUsers])

  useEffect(() => {
    setTimeout(() => { void fetchUserTypeTabCounts() }, 0)
  }, [fetchUserTypeTabCounts])

  function handleSearch(v: string) {
    setSearchValue(v)
    if (searchTimeout) clearTimeout(searchTimeout)
    setSearchTimeout(setTimeout(() => { setSearch(v); setPage(1) }, 350))
  }

  function handleUserTypeTabChange(tabKey: typeof userTypeTabs[number]["key"]) {
    setActiveUserTypeTab(tabKey)
    const tab = userTypeTabs.find(t => t.key === tabKey)
    if (tab) {
      setUserTypeFilter(tab.userType)
      setPage(1)
    }
  }

  async function handleToggleStatus(userId: string, currentStatus: string) {
    const newStatus = currentStatus === "SUSPENDED" ? "ACTIVE" : "SUSPENDED"
    const prevData = data ? { ...data, users: data.users.map(u => ({ ...u })) } : data
    setData(cur => cur ? { ...cur, users: cur.users.map(u => u.id === userId ? { ...u, accountStatus: newStatus } : u) } : cur)
    setActionLoading(userId)
    try {
      const { error } = await api.patch(`/api/admin/users/${userId}`, { accountStatus: newStatus })
      if (error) throw new Error(error)
      await fetchUsers()
    } catch (err: unknown) {
      if (prevData) setData(prevData)
      setError(err instanceof Error ? err.message : "Failed to update status")
    } finally {
      setActionLoading(null)
    }
  }

  function openUserDetail(user: User) {
    setSelectedUser(user)
  }

  async function handleDelete(userId: string) {
    setActionLoading(userId)
    setDeleteConfirm(null)
    try {
      const { error } = await api.delete(`/api/admin/users/${userId}`)
      if (error) throw new Error(error)
      if (selectedUser?.id === userId) { setSelectedUser(null) }
      await fetchUsers()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete user")
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Users</h1>
          <p className="mt-1 text-sm text-muted">{data ? `${data.total} total users` : "Loading..."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ListFreshness
            lastUpdated={lastUpdated}
            refreshing={loading}
            onRefresh={() => { void fetchUsers() }}
            onClearCache={() => { clearApiCache(); void fetchUsers() }}
          />
          <ExportButton exportPath="/api/admin/exports/users" filename="users.csv" />
        </div>
      </div>

      {/* User Type Tabs with Counts */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1">
        {userTypeTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => handleUserTypeTabChange(tab.key)}
            className={cn(
              "touch-target flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all border border-border",
              activeUserTypeTab === tab.key
                ? "bg-accent text-white border-accent shadow-sm"
                : "text-muted hover:text-foreground hover:border-primary/30"
            )}
          >
            <span>{tab.label}</span>
            {userTypeTabCounts[tab.key] !== undefined && (
              <span className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] font-medium",
                activeUserTypeTab === tab.key ? "bg-white/20 text-white" : "bg-muted/10 text-muted"
              )}>
                {userTypeTabCounts[tab.key]}
              </span>
            )}
          </button>
        ))}
      </div>

      <UserFilters
        searchValue={searchValue}
        activeFilter={activeFilter}
        onSearchChange={handleSearch}
        onClearSearch={() => { setSearchValue(""); setSearch(""); setPage(1) }}
        onFilterChange={(f) => { setActiveFilter(f); setPage(1) }}
      />

      {error && (
        <div className="flex items-center gap-2.5 rounded-xl bg-error-50 px-4 py-3 text-sm text-red-700 border border-red-100">
          <AlertCircle size={16} className="shrink-0" />
          {error}
        </div>
      )}

      <AdminDataGrid
        data={data?.users || []}
        columns={userColumns as any}
        totalCount={data?.total || 0}
        page={page}
        pageSize={data?.pageSize || 20}
        onPageChange={setPage}
        enableSelection
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyMessage="No users found"
        showSearch={false}
        filterOptions={[
          { label: "All", value: "All" },
          { label: "Active", value: "Active" },
          { label: "Pending", value: "Pending" },
          { label: "Suspended", value: "Suspended" },
        ]}
        currentFilter={activeFilter}
        onFilterChange={(f) => {
          setActiveFilter(f)
          setPage(1)
        }}
        actions={({ row }) => {
          const u = row.original
          return (
            <>
              <button
                onClick={() => {
                  openUserDetail(u)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left text-foreground hover:bg-gray-50 transition-colors"
              >
                <Eye size={13} className="shrink-0" />
                View
              </button>
              <Separator orient="vertical" className="my-1.5" />
              <PermissionGuard permission="users" action="write" redirect={false}>
                <button
                  onClick={() => handleToggleStatus(u.id, u.accountStatus)}
                  disabled={actionLoading === u.id}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left transition-colors",
                    actionLoading === u.id && "opacity-50",
                    u.accountStatus === "SUSPENDED"
                      ? "text-success hover:bg-success/10"
                      : "text-warning hover:bg-warning/10"
                  )}
                  title={
                    u.accountStatus === "SUSPENDED" ? "Activate" : "Suspend"
                  }
                >
                  {actionLoading === u.id ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : u.accountStatus === "SUSPENDED" ? (
                    <Shield size={13} />
                  ) : (
                    <ShieldOff size={13} />
                  )}
                  {u.accountStatus === "SUSPENDED" ? "Activate" : "Suspend"}
                </button>
              </PermissionGuard>
              <Separator orient="vertical" className="my-1.5" />
              <PermissionGuard permission="users" action="write" redirect={false}>
                <button
                  onClick={() => setDeleteConfirm(u.id)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-left text-error hover:bg-error-50 transition-colors"
                >
                  <Trash2 size={13} className="shrink-0" />
                  Delete
                </button>
              </PermissionGuard>
            </>
          )
        }}
      />

      <BulkActionsBar
        selectedIds={selectedIds}
        onClear={() => setSelectedIds([])}
        actions={[
          { label: "Delete", action: "delete", variant: "destructive", requiresConfirmation: true },
          { label: "Suspend", action: "suspend", requiresConfirmation: true },
          { label: "Activate", action: "activate", requiresConfirmation: true },
        ]}
        onAction={async (action) => {
          setActionLoading("bulk")
          try {
            const { error } = await api.post("/api/admin/users/bulk", { ids: selectedIds, action })
            if (error) throw new Error(error)
            setSelectedIds([])
            await fetchUsers()
          } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Bulk action failed")
          } finally {
            setActionLoading(null)
          }
        }}
        loading={actionLoading === "bulk"}
      />

      <UserModal
        user={selectedUser}
        open={selectedUser !== null}
        onClose={() => { setSelectedUser(null) }}
        onStatusChange={(userId, newStatus) => handleToggleStatus(userId, newStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE")}
        loading={actionLoading}
      />
    </div>
  )
}
