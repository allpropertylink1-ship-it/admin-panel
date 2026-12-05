"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { AlertCircle, Loader2, Trash2 } from "@/components/ui/icons"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface BlogComment {
  id: string
  postId: string
  authorName: string
  authorEmail: string | null
  content: string
  status: string
  parentId: string | null
  createdAt: string
  updatedAt: string
  post?: {
    id: string
    slug: string
    title: string
  }
}

interface PostOption {
  id: string
  slug: string
  title: string
}

const commentColumns: ColumnDef<BlogComment, any>[] = [
  {
    accessorKey: "content",
    id: "content",
    header: "Comment",
    cell: ({ row }: { row: Row<BlogComment> }) => (
      <p className="text-sm text-muted whitespace-pre-wrap line-clamp-2">{row.original.content}</p>
    ),
    size: 200,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "author",
    id: "author",
    header: "Author",
    cell: ({ row }: { row: Row<BlogComment> }) => {
      const c = row.original
      return (
        <div>
          <span className="font-medium text-foreground">{c.authorName}</span>
          {c.authorEmail && <p className="text-xs text-muted">{c.authorEmail}</p>}
        </div>
      )
    },
    size: 140,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "post",
    id: "post",
    header: "Post",
    cell: ({ row }: { row: Row<BlogComment> }) => (
      <span className="text-sm text-muted">{row.original.post?.title || "—"}</span>
    ),
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "status",
    id: "status",
    header: "Status",
    cell: ({ row }: { row: Row<BlogComment> }) => {
      const c = row.original
      const statusVariant = c.status === "APPROVED"
        ? "border-emerald/30 bg-emerald/10 text-emerald-700"
        : c.status === "PENDING"
          ? "border-amber/30 bg-amber/10 text-amber-700"
          : c.status === "REJECTED"
            ? "border-rose/30 bg-rose/10 text-rose-700"
            : "border-border bg-gray-50 text-muted"
      const statusLabel = c.status === "APPROVED" ? "Approved" : c.status === "PENDING" ? "Pending" : c.status === "REJECTED" ? "Rejected" : "Spam"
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
    accessorKey: "createdAt",
    id: "createdAt",
    header: "Date",
    cell: ({ row }: { row: Row<BlogComment> }) => (
      <span className="text-sm text-muted tabular-nums whitespace-nowrap">
        {new Date(row.original.createdAt).toLocaleDateString("en-KE", { month: "short", day: "numeric", year: "numeric" })}
      </span>
    ),
    size: 120,
    enableSorting: true,
    enableHiding: true,
  },
]

export default function BlogCommentsPage() {
  const [comments, setComments] = useState<BlogComment[]>([])
  const [posts, setPosts] = useState<PostOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [filterPost, setFilterPost] = useState("")
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const fetchComments = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams()
      if (filterStatus !== "all") params.set("status", filterStatus)
      if (filterPost) params.set("postId", filterPost)
      params.set("page", "1")
      params.set("limit", "100")

      const { data, error: err } = await api.get<{ comments: BlogComment[]; total: number }>(
        `/api/admin/blog/comments?${params.toString()}`
      )
      if (err || !data) throw new Error(err || "No data")
      setComments(data.comments)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load comments")
    } finally {
      setLoading(false)
    }
  }, [filterStatus, filterPost])

  const fetchPosts = useCallback(async () => {
    try {
      const { data, error: err } = await api.get<{ posts: PostOption[] }>("/api/blog/posts?limit=100&featured=false")
      if (err || !data) throw new Error(err || "No data")
      setPosts(data.posts)
    } catch {
      // Non-fatal — posts dropdown is optional
    }
  }, [])

  useEffect(() => {
    void (async () => { await Promise.all([fetchComments(), fetchPosts()]) })()
  }, [fetchComments, fetchPosts])

  const handleApprove = async (id: string) => {
    setActionLoading(id)
    try {
      const { error } = await api.patch(`/api/admin/blog/comments/${id}`, { status: "APPROVED" })
      if (error) throw new Error(error)
      await fetchComments()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to approve comment")
    } finally {
      setActionLoading(null)
    }
  }

  const handleReject = async (id: string) => {
    setActionLoading(id)
    try {
      const { error } = await api.patch(`/api/admin/blog/comments/${id}`, { status: "REJECTED" })
      if (error) throw new Error(error)
      await fetchComments()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to reject comment")
    } finally {
      setActionLoading(null)
    }
  }

  const handleSpam = async (id: string) => {
    setActionLoading(id)
    try {
      const { error } = await api.patch(`/api/admin/blog/comments/${id}`, { status: "SPAM" })
      if (error) throw new Error(error)
      await fetchComments()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to mark as spam")
    } finally {
      setActionLoading(null)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this comment?")) return
    setDeletingId(id)
    try {
      const { error } = await api.delete(`/api/admin/blog/comments/${id}`)
      if (error) throw new Error(error)
      await fetchComments()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete comment")
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Comment Moderation</h1>
          <p className="mt-1 text-sm text-muted">Review, approve, reject, or mark as spam</p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-error-50 px-4 py-3 text-sm text-red-700 border border-red-100">
          <AlertCircle size={16} className="shrink-0" />
          {error}
          <button onClick={() => setError("")} className="ml-auto rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200">Dismiss</button>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-3 items-end">
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground" htmlFor="comment-filter-status">Status</label>
            <select
              id="comment-filter-status"
              value={filterStatus}
              onChange={(e) => { setFilterStatus(e.target.value as "all" | "PENDING" | "APPROVED" | "REJECTED" | "SPAM") }}
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="all">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="SPAM">Spam</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground" htmlFor="comment-filter-post">Post</label>
            <select
              id="comment-filter-post"
              value={filterPost}
              onChange={(e) => setFilterPost(e.target.value)}
              className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="">All posts</option>
              {posts.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <AdminDataGrid
        data={comments}
        columns={commentColumns as any}
        totalCount={comments.length}
        page={1}
        pageSize={comments.length}
        onPageChange={() => {}}
        enableSelection={false}
        selectedIds={[]}
        onSelectionChange={() => {}}
        loading={loading}
        emptyMessage="No comments found"
        showSearch={false}
        actions={({ row }) => {
          const c = row.original
          return (
            <>
              {c.status === "PENDING" && (
                <>
                  <button
                    onClick={() => handleApprove(c.id)}
                    disabled={actionLoading === c.id}
                    className="flex w-full items-center gap-1.5 rounded-lg border border-emerald/30 bg-emerald/50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald/100 transition-colors disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <Separator orient="vertical" className="my-1.5" />
                  <button
                    onClick={() => handleReject(c.id)}
                    disabled={actionLoading === c.id}
                    className="flex w-full items-center gap-1.5 rounded-lg border border-rose/30 bg-rose/50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose/100 transition-colors disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <Separator orient="vertical" className="my-1.5" />
                </>
              )}
              {c.status === "APPROVED" && (
                <>
                  <button
                    onClick={() => handleReject(c.id)}
                    disabled={actionLoading === c.id}
                    className="flex w-full items-center gap-1.5 rounded-lg border border-rose/30 bg-rose/50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose/100 transition-colors disabled:opacity-50"
                  >
                    Reject
                  </button>
                  <Separator orient="vertical" className="my-1.5" />
                </>
              )}
              <button
                onClick={() => handleSpam(c.id)}
                disabled={actionLoading === c.id}
                className="flex w-full items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-error hover:bg-error-50 transition-colors disabled:opacity-50"
              >
                <Trash2 size={13} /> Spam
              </button>
              <Separator orient="vertical" className="my-1.5" />
              <button
                onClick={() => handleDelete(c.id)}
                disabled={deletingId === c.id}
                className="flex w-full items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-error hover:bg-error-50 transition-colors disabled:opacity-50"
              >
                <Trash2 size={13} /> Delete
              </button>
            </>
          )
        }}
      />
    </div>
  )
}
