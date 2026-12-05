"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { useRouter } from "next/navigation"
import { AlertCircle, Loader2, Plus, Pencil, Eye, Archive, Download, Clock } from "@/components/ui/icons"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface BlogPost {
  id: string
  slug: string
  title: string
  excerpt: string | null
  coverImage: string | null
  authorName: string
  categoryId: string | null
  status: string
  featured: boolean
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  category: { id: string; name: string; slug: string } | null
}

const blogColumns: ColumnDef<BlogPost, any>[] = [
  {
    accessorKey: "title",
    id: "title",
    header: "Title",
    cell: ({ row }: { row: Row<BlogPost> }) => {
      const p = row.original
      return (
        <div>
          <p className="text-sm font-medium text-foreground">{p.title}</p>
          {p.excerpt && <p className="max-w-xs truncate text-xs text-muted/70" title={p.excerpt}>{p.excerpt}</p>}
        </div>
      )
    },
    size: 200,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "authorName",
    id: "authorName",
    header: "Author",
    cell: ({ row }: { row: Row<BlogPost> }) => (
      <span className="text-sm text-muted">{row.original.authorName}</span>
    ),
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "category",
    id: "category",
    header: "Category",
    cell: ({ row }: { row: Row<BlogPost> }) => (
      <span className="text-sm text-muted">{row.original.category?.name || "—"}</span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "status",
    id: "status",
    header: "Status",
    cell: ({ row }: { row: Row<BlogPost> }) => {
      const p = row.original
      const statusVariant = p.status === "PUBLISHED"
        ? "border-emerald/30 bg-emerald/10 text-emerald-700"
        : p.status === "DRAFT"
          ? "border-amber/30 bg-amber/10 text-amber-700"
          : "border-border bg-gray-50 text-muted"
      const statusLabel = p.status === "PUBLISHED" ? "Published" : p.status === "DRAFT" ? "Draft" : "Archived"
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold border ${statusVariant}`}>
          {statusLabel}
        </span>
      )
    },
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "text-center" },
  },
  {
    accessorKey: "publishedAt",
    id: "publishedAt",
    header: "Published",
    cell: ({ row }: { row: Row<BlogPost> }) => (
      <span className="text-sm text-muted tabular-nums whitespace-nowrap">
        {row.original.publishedAt ? new Date(row.original.publishedAt).toLocaleDateString("en-KE", { month: "short", day: "numeric", year: "numeric" }) : "—"}
      </span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
  },
]

export default function BlogListPage() {
  const router = useRouter()
  const [posts, setPosts] = useState<BlogPost[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [bulkAction, setBulkAction] = useState<"publish" | "archive" | "delete" | null>(null)
  const [filterStatus, setFilterStatus] = useState("all")
  const [searchQuery, setSearchQuery] = useState("")

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      if (filterStatus !== "all") params.set("status", filterStatus)
      if (searchQuery) params.set("search", searchQuery)
      params.set("page", "1")
      params.set("limit", "100")

      const { data, error } = await api.get<{ posts: BlogPost[]; total: number }>(
        `/api/admin/blog/posts?${params.toString()}`
      )
      if (error || !data) throw new Error(error || "No data")
      setPosts(data.posts)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load posts")
    } finally {
      setLoading(false)
    }
  }, [filterStatus, searchQuery])

  useEffect(() => { void (async () => { await fetchPosts() })() }, [fetchPosts])

  async function handlePublish(id: string) {
    setActionLoading(id)
    try {
      const { error } = await api.post(`/api/admin/blog/posts/${id}/publish`)
      if (error) throw new Error(error)
      await fetchPosts()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to publish")
    } finally {
      setActionLoading(null)
    }
  }

  async function handleArchive(id: string) {
    if (!confirm("Archive this post? It will be removed from the site.")) return
    setActionLoading(id)
    try {
      const { error } = await api.delete(`/api/admin/blog/posts/${id}`)
      if (error) throw new Error(error)
      await fetchPosts()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to archive")
    } finally {
      setActionLoading(null)
    }
  }

  async function handleRestore(id: string) {
    if (!confirm("Restore this post? It will be set back to draft status.")) return
    setActionLoading(id)
    try {
      const { error } = await api.post(`/api/admin/blog/posts/${id}/restore`)
      if (error) throw new Error(error)
      await fetchPosts()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to restore")
    } finally {
      setActionLoading(null)
    }
  }

  async function handleExport() {
    try {
      const { blob, filename, error } = await api.download("/api/admin/blog/export?format=csv")
      if (error || !blob) throw new Error(error || "Export failed")
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename || "blog-posts.csv"
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Export failed")
    }
  }

  async function handleBulkAction() {
    if (!bulkAction || selectedIds.length === 0) return
    if (bulkAction === "delete" && !confirm(`Delete ${selectedIds.length} post(s)? This cannot be undone.`)) return

    setActionLoading("bulk")
    try {
      for (const id of selectedIds) {
        if (bulkAction === "publish") {
          await api.post(`/api/admin/blog/posts/${id}/publish`)
        } else {
          await api.delete(`/api/admin/blog/posts/${id}`)
        }
      }
      setSelectedIds([])
      setBulkAction(null)
      await fetchPosts()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Bulk action failed")
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Blog</h1>
          <p className="mt-1 text-sm text-muted">Manage blog posts.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExport}
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-card transition-all inline-flex items-center gap-2">
            <Download size={16} /> Export
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-error-50 px-4 py-3 text-sm text-red-700 border border-red-100">
          <AlertCircle size={16} className="shrink-0" />
          {error}
          <button onClick={fetchPosts} className="ml-auto rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200">Retry</button>
        </div>
      )}

      <AdminDataGrid
        data={posts}
        columns={blogColumns as any}
        totalCount={posts.length}
        page={1}
        pageSize={posts.length}
        onPageChange={() => {}}
        enableSelection
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        loading={loading}
        emptyMessage="No posts found"
        showSearch={false}
        actions={({ row }) => {
          const p = row.original
          return (
            <>
              <a
                href={`/blog/${p.slug}`}
                target="_blank" rel="noopener noreferrer"
                className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
              >
                <Eye size={13} />
                View
              </a>
              <Separator orient="vertical" className="my-1.5" />
              <button
                onClick={() => router.push(`/dashboard/blog/${p.id}/edit`)}
                className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
              >
                <Pencil size={13} />
                Edit
              </button>
              <Separator orient="vertical" className="my-1.5" />
              {p.status === "DRAFT" && (
                <button
                  onClick={() => handlePublish(p.id)}
                  disabled={actionLoading === p.id}
                  className="flex w-full items-center gap-2 rounded-lg border border-emerald/30 bg-emerald/50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald/100 transition-colors disabled:opacity-50"
                >
                  Publish
                </button>
              )}
              {p.status === "ARCHIVED" ? (
                <button
                  onClick={() => handleRestore(p.id)}
                  disabled={actionLoading === p.id}
                  className="flex w-full items-center gap-2 rounded-lg border border-emerald/30 bg-emerald/50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald/100 transition-colors disabled:opacity-50"
                >
                  Restore
                </button>
              ) : (
                <button
                  onClick={() => handleArchive(p.id)}
                  disabled={actionLoading === p.id}
                  className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-error hover:bg-error-50 transition-colors disabled:opacity-50"
                >
                  <Archive size={13} />
                  Archive
                </button>
              )}
              <Separator orient="vertical" className="my-1.5" />
              <a
                href={`/dashboard/blog/${p.id}/revisions`}
                className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
              >
                <Clock size={13} />
                Revisions
              </a>
            </>
          )
        }}
      />

      <div className="mt-4 flex justify-end">
        {/* Pagination handled inside AdminDataGrid footer */}
      </div>
    </div>
  )
}
