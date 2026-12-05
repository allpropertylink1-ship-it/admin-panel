"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { Plus, Pencil, Trash2, AlertCircle } from "@/components/ui/icons"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface BlogTag {
  id: string
  name: string
  slug: string
  color: string | null
  createdAt: string
  updatedAt: string
}

const tagColumns: ColumnDef<BlogTag, any>[] = [
  {
    accessorKey: "name",
    id: "name",
    header: "Name",
    cell: ({ row }: { row: Row<BlogTag> }) => (
      <span className="font-medium text-foreground">{row.original.name}</span>
    ),
    size: 160,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "slug",
    id: "slug",
    header: "Slug",
    cell: ({ row }: { row: Row<BlogTag> }) => (
      <span className="text-xs text-muted">{row.original.slug}</span>
    ),
    size: 120,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "color",
    id: "color",
    header: "Color",
    cell: ({ row }: { row: Row<BlogTag> }) => {
      const c = row.original
      const colorVariant = c.color
        ? `border-${c.color}/30 bg-${c.color}/10 text-${c.color}`
        : "border-border bg-gray-50 text-muted"
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-xs font-medium border ${colorVariant}`}>
          {c.color || "—"}
        </span>
      )
    },
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "text-center" },
  },
]

export default function BlogTagsPage() {
  const [tags, setTags] = useState<BlogTag[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formName, setFormName] = useState("")
  const [formColor, setFormColor] = useState("")
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const COLORS = [
    "slate", "gray", "zinc", "neutral", "stone",
    "red", "orange", "amber", "yellow", "lime",
    "green", "emerald", "teal", "cyan", "sky",
    "blue", "indigo", "violet", "purple", "fuchsia", "pink", "rose",
    "primary", "error", "accent", "gold",
  ]

  const fetchTags = useCallback(async () => {
    setLoading(true)
    try {
      const { data, error: err } = await api.get<{ tags: BlogTag[]; total: number }>("/api/admin/blog/tags")
      if (err || !data) throw new Error(err || "No data")
      setTags(data.tags)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load tags")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void (async () => { await fetchTags() })() }, [fetchTags])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (editingId) {
        const { error } = await api.patch(`/api/admin/blog/tags/${editingId}`, { name: formName, color: formColor || null })
        if (error) throw new Error(error)
      } else {
        const { error } = await api.post("/api/admin/blog/tags", { name: formName, color: formColor || null })
        if (error) throw new Error(error)
      }
      setEditingId(null)
      setFormName("")
      setFormColor("")
      await fetchTags()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const handleEdit = (tag: BlogTag) => {
    setEditingId(tag.id)
    setFormName(tag.name)
    setFormColor(tag.color || "")
  }

  const handleCancel = () => {
    setEditingId(null)
    setFormName("")
    setFormColor("")
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this tag? Posts using it will lose the tag assignment.")) return
    setDeletingId(id)
    try {
      const { error } = await api.delete(`/api/admin/blog/tags/${id}`)
      if (error) throw new Error(error)
      await fetchTags()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Delete failed")
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Blog Tags</h1>
          <p className="mt-1 text-sm text-muted">Organize posts with tags</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setEditingId(editingId ? null : null)}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            <Plus size={16} />
            {editingId ? "Cancel" : "New Tag"}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-error-50 px-4 py-3 text-sm text-red-700 border border-red-100">
          <AlertCircle size={16} className="shrink-0" />
          {error}
          <button onClick={() => setError("")} className="ml-auto rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200">Dismiss</button>
        </div>
      )}

      {editingId ? (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="tag-name">Name</label>
              <input
                id="tag-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                autoFocus
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                disabled={saving}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="tag-color">Color</label>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setFormColor(c)}
                    className={`w-8 h-8 rounded-lg border border-border transition-colors ${formColor === c ? "ring-2 ring-primary" : "hover:border-primary/30"}`}
                    style={{ backgroundColor: c === "gold" ? "#d97706" : c }}
                  />
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">Pick a color for the tag badge</p>
            </div>
            <div className="flex justify-end gap-2 pt-4">
              <button type="button" onClick={handleCancel} className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-gray-50 transition-colors disabled:opacity-50" disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50" disabled={saving || !formName.trim()}>
                {saving ? "Saving…" : editingId ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <AdminDataGrid
          data={tags}
          columns={tagColumns as any}
          totalCount={tags.length}
          page={1}
          pageSize={tags.length}
          onPageChange={() => {}}
          enableSelection={false}
          selectedIds={[]}
          onSelectionChange={() => {}}
          loading={loading}
          emptyMessage="No tags yet. Create your first tag."
          showSearch={false}
          actions={({ row }) => {
            const tag = row.original
            return (
              <>
                <button
                  onClick={() => handleEdit(tag)}
                  className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
                >
                  <Pencil size={13} /> Edit
                </button>
                <Separator orient="vertical" className="my-1.5" />
                <button
                  onClick={() => handleDelete(tag.id)}
                  disabled={deletingId === tag.id}
                  className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-error hover:bg-error-50 transition-colors disabled:opacity-50"
                >
                  <Trash2 size={13} /> Delete
                </button>
              </>
            )
          }}
        />
      )}
    </div>
  )
}
