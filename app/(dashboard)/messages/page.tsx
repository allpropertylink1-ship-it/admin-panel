"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { AlertCircle, Loader2, Mail, CheckCircle, Trash2 } from "@/components/ui/icons"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface ContactMessage {
  id: string
  name: string
  email: string
  subject: string | null
  message: string
  read: boolean
  resolved: boolean
  createdAt: string
}

interface MessagesResponse {
  messages: ContactMessage[]
  total: number
  page: number
  limit: number
  totalPages: number
  unreadCount: number
}

const messageColumns: ColumnDef<ContactMessage, any>[] = [
  {
    accessorKey: "name",
    id: "name",
    header: "From",
    cell: ({ row }: { row: Row<ContactMessage> }) => {
      const m = row.original
      return (
        <div>
          <p className={cn("text-sm", !m.read ? "font-semibold text-foreground" : "text-foreground")}>
            {m.name}
          </p>
          <p className="text-xs text-muted">{m.email}</p>
        </div>
      )
    },
    size: 160,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "subject",
    id: "subject",
    header: "Subject",
    cell: ({ row }: { row: Row<ContactMessage> }) => {
      const m = row.original
      return (
        <div>
          <p className="max-w-xs truncate text-sm text-foreground" title={m.subject || undefined}>
            {m.subject || "—"}
          </p>
          <p className="max-w-xs truncate text-xs text-muted/70">{m.message}</p>
        </div>
      )
    },
    size: 200,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "createdAt",
    id: "createdAt",
    header: "Received",
    cell: ({ row }: { row: Row<ContactMessage> }) => (
      <span className="text-xs text-muted tabular-nums whitespace-nowrap">
        {new Date(row.original.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
      </span>
    ),
    size: 120,
    enableSorting: true,
    enableHiding: true,
  },
  {
    accessorKey: "status",
    id: "status",
    header: "Status",
    cell: ({ row }: { row: Row<ContactMessage> }) => {
      const m = row.original
      return (
        <div className="flex flex-wrap gap-1">
          {!m.read && (
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
              Unread
            </span>
          )}
          {m.resolved && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <CheckCircle size={12} />Resolved
            </span>
          )}
        </div>
      )
    },
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "text-center" },
  },
]

export default function MessagesPage() {
  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [unreadCount, setUnreadCount] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState("")
  const [searchInput, setSearchInput] = useState("")
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [selected, setSelected] = useState<ContactMessage | null>(null)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const limit = 20

  const fetchMessages = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("limit", String(limit))
      if (search) params.set("search", search)
      if (unreadOnly) params.set("unread", "1")
      const { data, error } = await api.get<MessagesResponse>(`/api/admin/messages?${params}`)
      if (error || !data) throw new Error(error || "No data")
      setMessages(data.messages)
      setTotal(data.total)
      setTotalPages(data.totalPages)
      setUnreadCount(data.unreadCount)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load messages")
    } finally {
      setLoading(false)
    }
  }, [page, search, unreadOnly])

  useEffect(() => { void (async () => { await fetchMessages() })() }, [fetchMessages])

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearch(searchInput)
    setPage(1)
  }

  async function markRead(msg: ContactMessage, read: boolean) {
    setActionLoading(msg.id)
    try {
      const { error } = await api.patch(`/api/admin/messages/${msg.id}`, { read })
      if (error) throw new Error(error)
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, read } : m)))
      if (selected?.id === msg.id) setSelected({ ...selected, read })
      setUnreadCount((c) => (read ? Math.max(0, c - 1) : c + 1))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update")
    } finally {
      setActionLoading(null)
    }
  }

  async function markResolved(msg: ContactMessage, resolved: boolean) {
    setActionLoading(msg.id)
    try {
      const { error } = await api.patch(`/api/admin/messages/${msg.id}`, { resolved })
      if (error) throw new Error(error)
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? { ...m, resolved } : m)))
      if (selected?.id === msg.id) setSelected({ ...selected, resolved })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update")
    } finally {
      setActionLoading(null)
    }
  }

  async function handleDelete(id: string) {
    setActionLoading(id)
    try {
      const { error } = await api.delete(`/api/admin/messages/${id}`)
      if (error) throw new Error(error)
      setMessages((prev) => prev.filter((m) => m.id !== id))
      if (selected?.id === id) setSelected(null)
      await fetchMessages()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete")
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Contact Messages</h1>
          <p className="mt-1 text-sm text-muted">
            {total} total{unreadCount > 0 ? ` · ${unreadCount} unread` : ""}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={() => { setUnreadOnly((v) => !v); setPage(1) }}
            className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30"
          />
          Unread only
        </label>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search name, email, subject, message…"
          className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted/60 focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <button
          type="submit"
          className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
        >
          Search
        </button>
        {(search || searchInput) && (
          <button
            type="button"
            onClick={() => { setSearchInput(""); setSearch(""); setPage(1) }}
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-gray-50 transition-colors"
          >
            Clear
          </button>
        )}
      </form>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-error-50 px-4 py-3 text-sm text-red-700 border border-red-100">
          <AlertCircle size={16} className="shrink-0" />
          {error}
          <button onClick={fetchMessages} className="ml-auto rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200">Retry</button>
        </div>
      )}

      <AdminDataGrid
        data={messages}
        columns={messageColumns as any}
        totalCount={total}
        page={page}
        pageSize={limit}
        onPageChange={setPage}
        enableSelection={false}
        selectedIds={[]}
        onSelectionChange={() => {}}
        loading={loading}
        emptyMessage="No messages found"
        showSearch={false}
        actions={({ row }) => {
          const m = row.original
          return (
            <>
              {!m.resolved && (
                <button
                  onClick={() => markResolved(m, true)}
                  disabled={actionLoading === m.id}
                  className="flex w-full items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-success hover:bg-success/10 transition-colors disabled:opacity-50"
                >
                  <CheckCircle size={13} />
                  Resolve
                </button>
              )}
              <Separator orient="vertical" className="my-1.5" />
              <button
                onClick={() => handleDelete(m.id)}
                disabled={actionLoading === m.id}
                className="flex w-full items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-error hover:bg-error-50 transition-colors disabled:opacity-50"
              >
                <Trash2 size={13} />
                Delete
              </button>
            </>
          )
        }}
      />
    </div>
  )
}
