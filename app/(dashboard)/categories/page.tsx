"use client"

import { useState, useEffect, useCallback } from "react"
import { api } from "@/lib/api-client"
import { PermissionGuard } from "@/components/PermissionGuard"
import { cn } from "@/lib/utils"
import { AlertCircle, Check, Loader2, Plus, Pencil, Trash2, Wrench } from "@/components/ui/icons"
import { AdminDataGrid } from "@/components/shared/AdminDataGrid"
import { Separator } from "@/components/ui/separator"
import type { LegacyColumnDef as ColumnDef, LegacyRow as Row } from "@tanstack/react-table/legacy";
interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  icon: string | null
  type: string
  parentId: string | null
  createdAt: string
  _count: { serviceListings: number }
}

const categoryColumns: ColumnDef<Category, any>[] = [
  {
    accessorKey: "name",
    id: "name",
    header: "Name",
    cell: ({ row }: { row: Row<Category> }) => {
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
    cell: ({ row }: { row: Row<Category> }) => (
      <span className="text-xs text-muted">{row.original.slug}</span>
    ),
    size: 100,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "type",
    id: "type",
    header: "Type",
    cell: ({ row }: { row: Row<Category> }) => (
      <span className="text-xs text-muted">{row.original.type}</span>
    ),
    size: 80,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "icon",
    id: "icon",
    header: "Icon",
    cell: ({ row }: { row: Row<Category> }) => (
      <span className="text-xs text-muted">{row.original.icon || "—"}</span>
    ),
    size: 80,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "parentId",
    id: "parentId",
    header: "Parent",
    cell: ({ row }: { row: Row<Category> }) => {
      const c = row.original
      const parentName = c.parentId ? (row.original as any)._parentName ?? "—" : "—"
      return (
        <span className="text-xs text-muted">{parentName}</span>
      )
    },
    size: 100,
    enableSorting: false,
    enableHiding: true,
  },
  {
    accessorKey: "listings",
    id: "listings",
    header: "Listings",
    cell: ({ row }: { row: Row<Category> }) => (
      <span className="text-sm text-foreground tabular-nums">{row.original._count.serviceListings}</span>
    ),
    size: 80,
    enableSorting: true,
    enableHiding: true,
    meta: { cellClassName: "text-center" },
  },
]

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [form, setForm] = useState({ name: "", description: "", icon: "", type: "BOTH", parentId: "" })
  const [formError, setFormError] = useState("")
  const [formLoading, setFormLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [seedLoading, setSeedLoading] = useState(false)
  const [seedResult, setSeedResult] = useState("")
  const [mergeSource, setMergeSource] = useState("")
  const [mergeTarget, setMergeTarget] = useState("")
  const [mergePreview, setMergePreview] = useState<{ sourceName: string; targetName: string; listings: number; children: number } | null>(null)
  const [mergeLoading, setMergeLoading] = useState(false)
  const [mergeResult, setMergeResult] = useState("")

  const fetchCategories = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const { data, error } = await api.get<{ categories: Category[] }>("/api/admin/categories")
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
    setForm({ name: "", description: "", icon: "", type: "BOTH", parentId: "" })
    setFormError("")
    setShowModal(true)
  }

  function openEdit(cat: Category) {
    setEditing(cat)
    setForm({ name: cat.name, description: cat.description || "", icon: cat.icon || "", type: cat.type, parentId: cat.parentId || "" })
    setFormError("")
    setShowModal(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError("")
    try {
      if (editing) {
        const { error } = await api.patch(`/api/admin/categories/${editing.id}`, form)
        if (error) throw new Error(error)
      } else {
        const { error } = await api.post("/api/admin/categories", form)
        if (error) throw new Error(error)
      }
      setShowModal(false)
      await fetchCategories()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to save category")
    }
  }

  async function handleDelete(id: string) {
    setActionLoading(id)
    try {
      const { error } = await api.delete(`/api/admin/categories/${id}`)
      if (error) throw new Error(error)
      await fetchCategories()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete category")
    } finally {
      setActionLoading(null)
    }
  }

  async function handleSeed() {
    setSeedLoading(true)
    try {
      const { data, error } = await api.post("/api/admin/categories/seed")
      if (error) throw new Error(error)
      setSeedResult((data as { message?: string })?.message || "Seeded")
      await fetchCategories()
    } catch (err: unknown) {
      setSeedResult(err instanceof Error ? err.message : "Seed failed")
    } finally {
      setSeedLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-heading">Categories</h1>
          <p className="mt-1 text-sm text-muted">Manage listing categories.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={openCreate}
            className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-card transition-all inline-flex items-center gap-2">
            <Plus size={16} /> Add Category
          </button>
          <button onClick={handleSeed} disabled={seedLoading}
            className={cn("rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-card transition-all inline-flex items-center gap-2", seedLoading && "opacity-50")}>
            <Wrench size={16} /> Seed Defaults
          </button>
        </div>
      </div>

      {seedResult && (
        <div className="rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-700 flex items-center gap-2">
          <Check size={16} /> {seedResult}
          <button onClick={() => setSeedResult("")} className="ml-auto text-green-600 hover:text-green-800">Dismiss</button>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-error-50 px-4 py-3 text-sm text-red-700 border border-red-100">
          <AlertCircle size={16} className="shrink-0" />
          {error}
          <button onClick={fetchCategories} className="ml-auto rounded-lg bg-red-100 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-200">Retry</button>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="animate-spin text-muted" />
          </div>
        ) : categories.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-muted">
            <Wrench size={48} className="mb-3 opacity-30" />
            <p className="text-sm font-medium text-foreground/60">No categories yet</p>
          </div>
        ) : (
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
                    disabled={actionLoading === c.id || c._count.serviceListings > 0}
                    title={c._count.serviceListings > 0 ? "Cannot delete: listings use this category" : "Delete"}
                    className="flex w-full items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-error hover:bg-error-50 transition-colors disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                    Delete
                  </button>
                </>
              )
            }}
          />
        )}
      </div>

      <PermissionGuard permission="categories" action="write" redirect={false}>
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
                  placeholder="e.g. Plumbing"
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="cat-type">Type</label>
                  <select
                    id="cat-type"
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="BOTH">BOTH</option>
                    <option value="FUNDI">FUNDI</option>
                    <option value="SERVICE_PROVIDER">SERVICE_PROVIDER</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="cat-icon">Icon</label>
                  <input
                    id="cat-icon"
                    value={form.icon}
                    onChange={(e) => setForm({ ...form, icon: e.target.value })}
                    placeholder="optional — text only, never emoji"
                    className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="cat-parent">Parent</label>
                  <select
                    id="cat-parent"
                    value={form.parentId}
                    onChange={(e) => setForm({ ...form, parentId: e.target.value })}
                    className="w-full rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  >
                    <option value="">None (top level)</option>
                    {categories.filter((c) => !editing || c.id !== editing.id).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-gray-50">Cancel</button>
                <button type="submit" disabled={formLoading}
                  className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-hover disabled:opacity-50 inline-flex items-center gap-2">
                  {formLoading && <Loader2 size={14} className="animate-spin" />}
                  {editing ? "Save Changes" : "Create Category"}
                </button>
              </div>
            </form>
          </div>
        )}
      </PermissionGuard>
    </div>
  )
}
