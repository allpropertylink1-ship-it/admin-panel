"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { AlertCircle, Loader2, Plus, Pencil, Trash2 } from "@/components/ui/icons"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface BlogCategory {
  id: string
  name: string
  slug: string
  description: string | null
  color: string | null
  _count: { posts: number }
}

const categoryColumns: ColumnDef<BlogCategory, any>[] = [
  {
    accessorKey: "name",
    id: "name",
    header: "Name",
    cell: ({ row }: { row: Row<BlogCategory> }) => {
      const c = row.original
      return (
        <div>
          <p className="text-sm font-medium text-foreground">{c.name}</p>
          {c.description && <p className="max-w-xs truncate text-xs text-muted/70" title={c.description}>{c.description}</p>}
        </div>
      )
    },
    size: 160,
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "slug",
    id: "slug",
    header: "Slug",
    cell: ({ row }: { row: Row<BlogCategory> }) => (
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
    cell: ({ row }: { row: Row<BlogCategory> }) => {
      const c = row.original
      const colorVariant = c.color
        ? `border-${c.color}/30 bg-${c.color}/10 text-${c.color}`
        : "border-border bg-gray-50 text-muted"
      return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium border ${colorVariant}`}>
          {c.color || "—"}
        </span>
      )
    },
    size: 100,
    enableSorting: false,
    enableHiding: true,
    meta: { cellClassName: "text-center" },
  },
  {
    accessorKey: "posts",
    id: "posts",
    header: "Posts",
    cell: ({ row }: { row: Row<BlogCategory> }) => (
      <span className="text-sm text-muted tabular-nums">{row.original._count.posts}</span>
    ),
    size: 80,
    enableSorting: true,
    enableHiding: true,
    meta: { cellClassName: "text-center" },
  },
]

export default function BlogCategoriesPage() {
  const [categories, setCategories] = useState<BlogCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<BlogCategory | null>(null)
  const [form, setForm] = useState({ name: "", slug: "", description: "", color: "" })
  const [formError, setFormError] = useState("")
  const [formLoading, setFormLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const fetchCategories = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const { data, error } = await api.get<{ categories: BlogCategory[] }>("/api/admin/blog/categories")
      if (error || !data) throw new Error(error || "No data")
      setCategories(data.categories)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load categories")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void (async () => { await fetchCategories() })() }, [fetchCategories])

  function openCreate() {
    setEditing(null)
    setForm({ name: "", slug: "", description: "", color: "" })
    setFormError("")
    setShowModal(true)
  }

  function openEdit(cat: BlogCategory) {
    setEditing(cat)
    setForm({ name: cat.name, slug: cat.slug, description: cat.description || "", color: cat.color || "" })
    setFormError("")
    setShowModal(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError("")
    if (!form.name.trim()) {
      setFormError("Name is required")
      return
    }
    const slug = form.slug.trim() || form.name.trim()
    setFormLoading(true)
    try {
      const payload = {
        name: form.name.trim(),
        slug,
        description: form.description || undefined,
        color: form.color || undefined,
      }
      const { error } = editing
        ? await api.patch(`/api/admin/blog/categories/${editing.id}`, payload)
        : await api.post("/api/admin/blog/categories", payload)
      if (error) throw new Error(error)
      setShowModal(false)
      await fetchCategories()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to save category")
    } finally {
      setFormLoading(false)
    }
  }

  async function handleDelete(id: string) {
    setActionLoading(id)
    try {
      const { error } = await api.delete(`/api/admin/blog/categories/${id}`)
      if (error) throw new Error(error)
      await fetchCategories()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete category")
    } finally {
      setActionLoading(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Blog Categories</h1>
          <p className="mt-1 text-sm text-muted">{categories.length} categories</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover transition-colors"
          >
            <Plus size={16} />
            Add Category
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

      <AdminDataGrid
        data={categories}
        columns={categoryColumns as any}
        totalCount={categories.length}
        page={1}
        pageSize={categories.length}
        onPageChange={() => {}}
        enableSelection={false}
        selectedIds={[]}
        onSelectionChange={() => {}}
        loading={loading}
        emptyMessage="No categories yet"
        showSearch={false}
        actions={({ row }) => {
          const c = row.original
          return (
            <>
              <button
                onClick={() => openEdit(c)}
                className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50 transition-colors"
              >
                <Pencil size={13} />
                Edit
              </button>
              <Separator orient="vertical" className="my-1.5" />
              <button
                onClick={() => handleDelete(c.id)}
                disabled={actionLoading === c.id}
                className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-error hover:bg-error-50 transition-colors disabled:opacity-50"
              >
                <Trash2 size={13} />
                Delete
              </button>
            </>
          )
        }}
      />

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setShowModal(false)}>
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-6 shadow-xl"
          >
            <h2 className="text-lg font-semibold text-foreground">{editing ? "Edit Category" : "Add Category"}</h2>
            {formError && (
              <div className="flex items-center gap-2 rounded-xl bg-error-50 px-4 py-3 text-sm text-red-700 border border-red-100">
                <AlertCircle size={16} className="shrink-0" />
                {formError}
              </div>
            )}
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="cat-name">Name</label>
              <input
                id="cat-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Market Trends"
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="cat-slug">Slug</label>
              <input
                id="cat-slug"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="e.g. market-trends"
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="cat-desc">Description</label>
              <textarea
                id="cat-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                rows={3}
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="cat-color">Accent color</label>
              <select
                id="cat-color"
                value={form.color}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="">None</option>
                <option value="teal">Teal</option>
                <option value="gold">Gold</option>
                <option value="amber">Amber</option>
                <option value="emerald">Emerald</option>
                <option value="rose">Rose</option>
              </select>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={formLoading}
                className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover transition-colors disabled:opacity-50"
              >
                {formLoading ? "Saving…" : editing ? "Save changes" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
