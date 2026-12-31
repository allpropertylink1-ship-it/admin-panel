"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { absUpload } from "@/lib/img"
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MoreVertical,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from "@/components/ui/icons"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ConfirmModal } from "@/components/shared/ConfirmModal"
import { PlatformBadge } from "@/components/shared/PlatformBadge"

interface PostJob {
  id: string
  status: string
  message: string | null
  platforms: string
  scheduledAt: string | null
  createdAt: string
  finishedAt: string | null
}

interface PlatformPost {
  id: string
  platform: string
  postUrl: string | null
  deletedAt: string | null
}

interface FreePost {
  id: string
  label: string | null
  body: string
  images: string[]
  link: string | null
  createdAt: string
  archivedAt: string | null
  metaPosts: PlatformPost[]
  shareJobs: PostJob[]
}

interface JobRow {
  id: string
  propertyId: string | null
  socialPostId: string | null
  propertyTitle: string
  platforms: string
  status: string
  message: string | null
  scheduledAt: string | null
  createdAt: string
  finishedAt: string | null
}

interface SocialStatus {
  tiktok?: { connected?: boolean }
  aiDraft?: boolean
  aiDraftKeySet?: boolean
  aiDraftModel?: string
  aiDraftModelFromAdmin?: boolean
}

const PLATFORM_OPTIONS: { id: string; label: string }[] = [
  { id: "FACEBOOK", label: "Facebook Page" },
  { id: "INSTAGRAM", label: "Instagram" },
  { id: "TIKTOK", label: "TikTok" },
]

const CHAR_LIMITS: Record<string, number> = {
  FACEBOOK: 63206,
  INSTAGRAM: 2200,
  TIKTOK: 2200,
}

const TEMPLATES: {
  id: string
  label: string
  fields: { key: string; label: string }[]
  build: (v: Record<string, string>) => string
}[] = [
  {
    id: "just-listed",
    label: "Just listed",
    fields: [
      { key: "title", label: "Listing title" },
      { key: "city", label: "City" },
      { key: "price", label: "Price" },
    ],
    build: (v) => {
      const cityTag = (v.city || "").replace(/[^a-zA-Z0-9]/g, "")
      return [
        `Just listed: ${v.title || "a new property"} in ${v.city || "Kenya"}${v.price ? ` — ${v.price}` : ""}.`,
        "See photos and full details on All Property Link.",
        `#AllPropertyLink #Kenya${cityTag ? ` #${cityTag}` : ""}`,
      ].join("\n\n")
    },
  },
  {
    id: "open-house",
    label: "Open house",
    fields: [
      { key: "title", label: "Listing title" },
      { key: "date", label: "Date" },
      { key: "time", label: "Time" },
      { key: "place", label: "Place" },
    ],
    build: (v) =>
      [
        `Open house: ${v.title || "viewing"}.`,
        `Date: ${v.date || "to be confirmed"}${v.time ? ` at ${v.time}` : ""}.`,
        v.place ? `Venue: ${v.place}.` : "",
        "Come and see it. Details on All Property Link.",
        "#AllPropertyLink #Kenya",
      ]
        .filter(Boolean)
        .join("\n\n"),
  },
  {
    id: "price-drop",
    label: "Price drop",
    fields: [
      { key: "title", label: "Listing title" },
      { key: "price", label: "New price" },
      { key: "city", label: "City" },
    ],
    build: (v) =>
      [
        `New price: ${v.title || "this listing"}${v.city ? ` in ${v.city}` : ""}${v.price ? ` is now ${v.price}` : " has a new price"}.`,
        "See photos and full details on All Property Link.",
        "#AllPropertyLink #Kenya",
      ].join("\n\n"),
  },
  {
    id: "service",
    label: "Service provider",
    fields: [
      { key: "name", label: "Business name" },
      { key: "service", label: "Service" },
      { key: "city", label: "City" },
    ],
    build: (v) =>
      [
        `${v.name || "A trusted provider"} offers ${v.service || "services"}${v.city ? ` in ${v.city}` : " in Kenya"}.`,
        "Find and contact trusted providers on All Property Link.",
        "#AllPropertyLink #Kenya",
      ].join("\n\n"),
  },
]

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

function platformNames(csv: string): string {
  return csv
    .split(",")
    .filter(Boolean)
    .map((p) => (p === "FACEBOOK" ? "Facebook" : p === "INSTAGRAM" ? "Instagram" : p === "TIKTOK" ? "TikTok" : p))
    .join(" + ")
}

function jobBadge(status: string): { label: string; className: string } {
  switch (status) {
    case "QUEUED":
      return { label: "Scheduled / waiting", className: "border-blue-200 bg-blue-50 text-blue-700" }
    case "POSTING":
      return { label: "Posting…", className: "border-blue-200 bg-blue-50 text-blue-700" }
    case "DONE":
      return { label: "Posted", className: "border-emerald-200 bg-emerald-50 text-emerald-700" }
    case "PARTIAL":
      return { label: "Partly posted", className: "border-amber-200 bg-amber-50 text-amber-700" }
    case "CANCELLED":
      return { label: "Cancelled", className: "border-slate-200 bg-slate-100 text-slate-600" }
    case "FAILED":
      return { label: "Failed", className: "border-red-200 bg-red-50 text-red-700" }
    default:
      return { label: status, className: "border-border bg-muted/10 text-muted" }
  }
}

export default function SocialPostsPage() {
  const [posts, setPosts] = useState<FreePost[]>([])
  const [jobs, setJobs] = useState<JobRow[]>([])
  const [status, setStatus] = useState<SocialStatus>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  // Composer
  const [label, setLabel] = useState("")
  const [body, setBody] = useState("")
  const [images, setImages] = useState<string[]>([])
  const [link, setLink] = useState("")
  const [platforms, setPlatforms] = useState<string[]>(["FACEBOOK", "INSTAGRAM"])
  const [when, setWhen] = useState("")
  const [templateId, setTemplateId] = useState("")
  const [templateValues, setTemplateValues] = useState<Record<string, string>>({})
  const [uploading, setUploading] = useState(false)
  const [drafting, setDrafting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const composerRef = useRef<HTMLDivElement>(null)

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<FreePost | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState("")

  // Free posts list filter
  const [statusFilter, setStatusFilter] = useState<"active" | "archived" | "all">("active")

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError("")
    try {
      const [postsRes, jobsRes, statusRes] = await Promise.all([
        api.get<{ posts: FreePost[] }>("/api/admin/social/posts"),
        api.get<{ jobs: JobRow[] }>("/api/admin/social/jobs"),
        api.get<SocialStatus>("/api/admin/social/status"),
      ])
      if (postsRes.error) throw new Error(postsRes.error)
      setPosts(postsRes.data?.posts || [])
      setJobs(jobsRes.data?.jobs || [])
      if (statusRes.data) setStatus(statusRes.data)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load social posts.")
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    void (async () => { await fetchAll() })()
  }, [fetchAll])

  // Poll while any job is still waiting or posting.
  useEffect(() => {
    if (!jobs.some((j) => j.status === "QUEUED" || j.status === "POSTING")) return
    const t = setInterval(() => { void fetchAll(true) }, 8000)
    return () => clearInterval(t)
  }, [jobs, fetchAll])

  const tiktokConnected = Boolean(status.tiktok?.connected)
  const template = TEMPLATES.find((t) => t.id === templateId) || null

  // Lowest character limit across the picked platforms (Facebook has no real cap).
  const activeLimit = platforms.length > 0
    ? Math.min(...platforms.map((p) => CHAR_LIMITS[p] ?? 4000))
    : 4000
  const tightPlatform = platforms.find((p) => (CHAR_LIMITS[p] ?? 4000) === activeLimit)
  const overLimit = activeLimit < 4000 && body.length > activeLimit

  function resetComposer() {
    setEditingId(null)
    setLabel("")
    setBody("")
    setImages([])
    setLink("")
    setWhen("")
    setTemplateId("")
    setTemplateValues({})
    if (fileRef.current) fileRef.current.value = ""
  }

  function startEdit(post: FreePost) {
    setEditingId(post.id)
    setLabel(post.label || "")
    setBody(post.body)
    setImages(post.images || [])
    setLink(post.link || "")
    setWhen("")
    setTemplateId("")
    setTemplateValues({})
    setMessage(null)
    requestAnimationFrame(() => composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }

  async function uploadImages(files: FileList | null) {
    if (!files || files.length === 0) return
    setUploading(true)
    setMessage(null)
    try {
      const added: string[] = []
      for (const file of Array.from(files).slice(0, 10)) {
        const fd = new FormData()
        fd.append("file", file)
        fd.append("folder", "social")
        const res = await fetch("/api/upload/public", { method: "POST", body: fd, credentials: "include" })
        const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
        if (!res.ok || !data.url) throw new Error(data.error || "Upload failed")
        added.push(data.url)
      }
      setImages((prev) => [...prev, ...added].slice(0, 10))
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Upload failed." })
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ""
    }
  }

  async function writeWithAi() {
    setDrafting(true)
    setMessage(null)
    try {
      const { data, error: err } = await api.post<{ text?: string }>("/api/admin/social/draft", {
        prompt: body.trim(),
        platform: platforms[0] || "FACEBOOK",
        kind: "free",
        facts: [label.trim()].filter(Boolean),
      })
      if (err || !data?.text) throw new Error(err || "AI draft failed.")
      setBody(data.text)
      setMessage({ type: "success", text: "Draft written by AI. Check and edit the text before posting." })
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "AI draft failed." })
    } finally {
      setDrafting(false)
    }
  }

  async function submitPost() {
    setMessage(null)
    if (!body.trim()) {
      setMessage({ type: "error", text: "Write the post text first." })
      return
    }

    if (editingId) {
      setSaving(true)
      try {
        const { error: err } = await api.patch<{ post?: unknown }>(`/api/admin/social/posts/${editingId}`, {
          label: label.trim(),
          body: body.trim(),
          images,
          link: link.trim() || null,
        })
        if (err) throw new Error(err)
        setMessage({ type: "success", text: "Post updated." })
        resetComposer()
        await fetchAll(true)
      } catch (e: unknown) {
        setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not update the post." })
      } finally {
        setSaving(false)
      }
      return
    }

    if (platforms.length === 0) {
      setMessage({ type: "error", text: "Pick at least one platform." })
      return
    }
    if ((platforms.includes("INSTAGRAM") || platforms.includes("TIKTOK")) && images.length === 0) {
      setMessage({ type: "error", text: "Instagram and TikTok posts need at least one photo." })
      return
    }
    if (overLimit) {
      setMessage({
        type: "error",
        text: `The text is over the ${tightPlatform ? platformNames(tightPlatform) : "platform"} limit of ${activeLimit} characters. Shorten it or remove that platform.`,
      })
      return
    }
    setSaving(true)
    try {
      const { data, error: err } = await api.post<{ job?: { queued?: boolean; message?: string } }>("/api/admin/social/posts", {
        label: label.trim(),
        body: body.trim(),
        images,
        link: link.trim() || null,
        platforms,
        scheduledAt: when ? new Date(when).toISOString() : null,
      })
      if (err) throw new Error(err)
      setMessage({
        type: "success",
        text: when
          ? `Post scheduled for ${formatDateTime(new Date(when).toISOString())}.`
          : (data?.job?.queued ? "Post queued. It will go out shortly." : "Post saved."),
      })
      resetComposer()
      await fetchAll(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not create the post." })
    } finally {
      setSaving(false)
    }
  }

  async function confirmDeletePost() {
    if (!deleteTarget) return
    setDeleteBusy(true)
    setDeleteError("")
    try {
      const { error: err } = await api.delete<{ success: boolean }>(`/api/admin/social/posts/${deleteTarget.id}`)
      if (err) throw new Error(err)
      if (editingId === deleteTarget.id) resetComposer()
      setMessage({ type: "success", text: "Post deleted." })
      setDeleteTarget(null)
      await fetchAll(true)
    } catch (e: unknown) {
      setDeleteError(e instanceof Error ? e.message : "Could not delete the post.")
    } finally {
      setDeleteBusy(false)
    }
  }

  async function setArchivedPost(post: FreePost, archived: boolean) {
    setMessage(null)
    try {
      const { error: err } = await api.patch<{ success: boolean }>(`/api/admin/social/posts/${post.id}/archive`, { archived })
      if (err) throw new Error(err)
      setMessage({ type: "success", text: archived ? "Post archived. Find it under Archived." : "Post restored." })
      if (editingId === post.id && archived) resetComposer()
      await fetchAll(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not update the post." })
    }
  }

  async function updateJob(job: JobRow, body: Record<string, unknown>) {
    try {
      const { error: err } = await api.patch<{ success: boolean }>(`/api/admin/social/jobs/${job.id}`, body)
      if (err) throw new Error(err)
      await fetchAll(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not update the job." })
    }
  }

  const pendingJobs = jobs.filter((j) => j.status === "QUEUED" || j.status === "POSTING")
  const finishedJobs = jobs.filter((j) => j.status !== "QUEUED" && j.status !== "POSTING")
  const activePosts = posts.filter((p) => !p.archivedAt)
  const archivedPosts = posts.filter((p) => Boolean(p.archivedAt))
  const shownPosts = statusFilter === "active" ? activePosts : statusFilter === "archived" ? archivedPosts : posts

  function renderJob(job: JobRow) {
    const badge = jobBadge(job.status)
    return (
      <div key={job.id} className="flex flex-wrap items-start gap-2 rounded-lg border border-border/70 px-3 py-2 text-sm">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-foreground">{job.propertyTitle}</p>
          <p className="text-xs text-muted">
            {job.socialPostId ? "Free post" : "Listing"} · {platformNames(job.platforms)}
            {job.scheduledAt ? ` · Starts ${formatDateTime(job.scheduledAt)}` : ` · ${formatDateTime(job.createdAt)}`}
          </p>
          {job.message && <p className="mt-0.5 break-words text-xs text-muted">{job.message}</p>}
        </div>
        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", badge.className)}>
          {badge.label}
        </span>
        {job.status === "QUEUED" && (
          <div className="flex gap-1.5">
            {job.scheduledAt && (
              <button
                type="button"
                onClick={() => { void updateJob(job, { scheduledAt: null }) }}
                className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-gray-50"
              >
                Post now
              </button>
            )}
            <button
              type="button"
              onClick={() => { void updateJob(job, { cancel: true }) }}
              className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-foreground">Social Posts</h1>
          <p className="mt-1 text-sm text-muted">
            Write a post that is not a listing, add photos, pick platforms, and post now or schedule it.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { void fetchAll() }}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-gray-50 transition-all disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : undefined} />
          Reload
        </button>
      </div>

      {message && (
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm",
            message.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          )}
        >
          {message.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span className="min-w-0 flex-1 break-words">{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-auto shrink-0 text-xs font-medium underline">Dismiss</button>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="shrink-0" />
          <span className="min-w-0 flex-1 break-words">{error}</span>
          <button onClick={() => setError("")} className="ml-auto shrink-0 text-xs font-medium underline">Dismiss</button>
        </div>
      )}

      {/* Composer */}
      <div ref={composerRef} className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">{editingId ? "Edit post" : "New post"}</p>
          {editingId && (
            <button
              type="button"
              onClick={resetComposer}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-muted hover:text-foreground"
            >
              <X size={12} />
              Cancel edit
            </button>
          )}
        </div>

        {editingId && (
          <p className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800">
            Editing a post that has not gone out yet. To change when or where it posts, use the scheduled job controls below.
          </p>
        )}

        {!editingId && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-muted">
              Internal name (optional)
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={120}
                placeholder="For example: November tips"
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              />
            </label>
            <label className="text-xs text-muted">
              Start with a template
              <select
                value={templateId}
                onChange={(e) => { setTemplateId(e.target.value); setTemplateValues({}) }}
                className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
              >
                <option value="">No template</option>
                {TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>
          </div>
        )}

        {editingId && (
          <label className="block text-xs text-muted">
            Internal name (optional)
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={120}
              placeholder="For example: November tips"
              className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </label>
        )}

        {!editingId && template && (
          <div className="rounded-lg border border-dashed border-border p-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {template.fields.map((field) => (
                <label key={field.key} className="text-xs text-muted">
                  {field.label}
                  <input
                    value={templateValues[field.key] || ""}
                    onChange={(e) => setTemplateValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setBody(template.build(templateValues))}
              className="mt-3 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-gray-50"
            >
              Fill text from template
            </button>
          </div>
        )}

        <label className="block text-xs text-muted">
          Post text
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            maxLength={4000}
            placeholder="Write the post text here, or use a template, or ask AI for a draft."
            className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-muted">
            <span className={cn(overLimit && "font-medium text-amber-700")}>{body.length} / 4000</span>
            {!editingId && activeLimit < 4000 && (
              <span className={cn(overLimit && "font-medium text-amber-700")}>
                · {tightPlatform ? platformNames(tightPlatform) : "Platform"} limit {activeLimit}
              </span>
            )}
          </span>
          {overLimit && (
            <span className="mt-1 block text-[11px] font-medium text-amber-700">
              The text is longer than the {tightPlatform ? platformNames(tightPlatform) : "platform"} limit. Shorten it or remove that platform.
            </span>
          )}
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { void writeWithAi() }}
            disabled={drafting}
            className="inline-flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10 disabled:opacity-50"
          >
            {drafting ? <Loader2 size={13} className="animate-spin" /> : null}
            {drafting ? "Writing…" : "AI draft"}
          </button>
          <span className="text-[11px] text-muted">
            {status.aiDraft
              ? `AI writes a draft with ${status.aiDraftModel}. Check it before posting. Change the model in Platform Settings.`
              : status.aiDraftKeySet
                ? "AI draft needs a model. Set AI draft model in Platform Settings."
                : "AI draft is not set up yet. Add AI_DRAFT_API_KEY (or ARK_API_KEY) to the backend .env, then restart."}
          </span>
        </div>

        <div>
          <p className="text-xs text-muted">
            Photos ({images.length}/10{!editingId ? " · Instagram and TikTok need at least one" : ""})
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {images.map((img) => (
              <div key={img} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={absUpload(img)} alt="Post photo" className="h-16 w-16 rounded-lg object-cover bg-muted/10" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((x) => x !== img))}
                  aria-label="Remove photo"
                  className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                >
                  <X size={11} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading || images.length >= 10}
              className="inline-flex h-16 items-center justify-center rounded-lg border border-dashed border-border px-4 text-xs font-medium text-muted hover:text-foreground disabled:opacity-50"
            >
              {uploading ? "Uploading…" : "Add photos"}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => { void uploadImages(e.target.files) }}
            />
          </div>
        </div>

        <div className={cn("grid gap-3", editingId ? "grid-cols-1" : "sm:grid-cols-2")}>
          <label className="text-xs text-muted">
            Link (optional)
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://allpropertylink.com/..."
              className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
            />
          </label>
          {!editingId && (
            <label className="text-xs text-muted">
              Post now, or pick a start time (your local time; Kenya time for the office)
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="datetime-local"
                  value={when}
                  onChange={(e) => setWhen(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                />
                {when && (
                  <button
                    type="button"
                    onClick={() => setWhen("")}
                    className="shrink-0 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted hover:text-foreground"
                  >
                    Clear
                  </button>
                )}
              </div>
            </label>
          )}
        </div>

        {!editingId && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">Platforms:</span>
            {PLATFORM_OPTIONS.map((opt) => {
              const disabled = opt.id === "TIKTOK" && !tiktokConnected
              const checked = platforms.includes(opt.id)
              return (
                <label
                  key={opt.id}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs",
                    checked ? "border-primary/40 bg-primary/5" : "border-border",
                    disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={disabled}
                    onChange={(e) =>
                      setPlatforms((prev) => (e.target.checked ? Array.from(new Set([...prev, opt.id])) : prev.filter((x) => x !== opt.id)))
                    }
                  />
                  {opt.id === "TIKTOK" && !tiktokConnected ? "TikTok (not connected)" : opt.label}
                </label>
              )
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => { void submitPost() }}
            disabled={saving || uploading}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : null}
            {editingId ? "Save changes" : when ? "Schedule post" : "Post now"}
          </button>
          <span className="text-[11px] text-muted">
            {editingId
              ? "Saving changes updates the post text, photos and link."
              : "Facebook posts can be text only. Instagram and TikTok need photos."}
          </span>
        </div>
      </div>

      {/* Scheduled and in-progress jobs */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Clock size={14} />
          Scheduled and in progress
        </p>
        {pendingJobs.length === 0 ? (
          <p className="text-sm text-muted">No posts are waiting to go out.</p>
        ) : (
          <div className="space-y-2">{pendingJobs.map(renderJob)}</div>
        )}

        {finishedJobs.length > 0 && (
          <details className="group mt-4 border-t border-border pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-muted [&::-webkit-details-marker]:hidden">
              <span>Recent history ({finishedJobs.length})</span>
              <X size={12} className="rotate-45 transition-transform group-open:rotate-0" />
            </summary>
            <div className="mt-2 space-y-2">{finishedJobs.map(renderJob)}</div>
          </details>
        )}
      </div>

      {/* Free posts list */}
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-foreground">
            {statusFilter === "active" ? "Active posts" : statusFilter === "archived" ? "Archived posts" : "All posts"} ({shownPosts.length})
          </p>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "active" | "archived" | "all")}
            aria-label="Filter posts by status"
            className="ml-auto rounded-lg border border-border bg-card px-2.5 py-1 text-xs text-foreground"
          >
            <option value="active">Active ({activePosts.length})</option>
            <option value="archived">Archived ({archivedPosts.length})</option>
            <option value="all">All ({posts.length})</option>
          </select>
        </div>
        {loading && posts.length === 0 ? (
          <div className="flex items-center justify-center rounded-xl border border-border bg-card py-16">
            <Loader2 size={24} className="animate-spin text-muted" />
          </div>
        ) : shownPosts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
            <p className="text-sm font-medium text-foreground">
              {posts.length === 0 ? "No posts yet" : statusFilter === "archived" ? "No archived posts" : "No active posts"}
            </p>
            <p className="mt-1 text-sm text-muted">
              {posts.length === 0
                ? "Use the form above to write your first post."
                : statusFilter === "archived"
                  ? "Use the ⋯ menu on a post to archive it."
                  : "Switch the filter to see archived posts."}
            </p>
          </div>
        ) : (
          <div className="space-y-2 sm:space-y-3">
            {shownPosts.map((post) => {
              const job = post.shareJobs[0]
              const badge = job ? jobBadge(job.status) : null
              const livePosts = post.metaPosts.filter((m) => !m.deletedAt)
              const editable = post.metaPosts.length === 0
              return (
                <div
                  key={post.id}
                  className={cn(
                    "rounded-xl border border-border bg-card p-3 shadow-sm sm:p-4",
                    editingId === post.id && "ring-2 ring-primary/30",
                    post.archivedAt && "bg-muted/[0.03]"
                  )}
                >
                  <div className="flex items-start gap-2.5 sm:gap-3">
                    {post.images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={absUpload(post.images[0])} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover bg-muted/10 sm:h-16 sm:w-20" />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-muted/10 text-[10px] text-muted sm:h-16 sm:w-20 sm:text-xs">
                        Text
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-1.5">
                        <p className="min-w-0 flex-1 truncate text-sm font-semibold leading-snug text-foreground">{post.label || "Post"}</p>
                        {editable && (
                          <button
                            type="button"
                            onClick={() => startEdit(post)}
                            className="hidden shrink-0 items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-gray-50 sm:inline-flex"
                          >
                            <Pencil size={11} />
                            Edit
                          </button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="-mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-gray-100 hover:text-foreground"
                              aria-label={`Actions for ${post.label || "post"}`}
                            >
                              <MoreVertical size={16} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            {editable && (
                              <DropdownMenuItem onSelect={() => startEdit(post)}>
                                <Pencil size={14} className="mr-2" />
                                Edit
                              </DropdownMenuItem>
                            )}
                            {livePosts.map((m) => (
                              <DropdownMenuItem key={m.id} asChild>
                                <a href={m.postUrl || "#"} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink size={14} className="mr-2" />
                                  View on {m.platform === "FACEBOOK" ? "Facebook" : m.platform === "INSTAGRAM" ? "Instagram" : "TikTok"}
                                </a>
                              </DropdownMenuItem>
                            ))}
                            {(editable || livePosts.length > 0) && <DropdownMenuSeparator />}
                            {post.archivedAt ? (
                              <DropdownMenuItem onSelect={() => { void setArchivedPost(post, false) }}>
                                <ArchiveRestore size={14} className="mr-2" />
                                Unarchive
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onSelect={() => { void setArchivedPost(post, true) }}>
                                <Archive size={14} className="mr-2" />
                                Archive
                              </DropdownMenuItem>
                            )}
                            {editable && (
                              <DropdownMenuItem
                                variant="destructive"
                                onSelect={() => { setDeleteTarget(post); setDeleteError("") }}
                              >
                                <Trash2 size={14} className="mr-2" />
                                Delete
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] sm:text-[11px]">
                        {editingId === post.id && (
                          <span className="rounded border border-primary/40 bg-primary/5 px-1.5 py-0.5 font-medium text-primary">Editing</span>
                        )}
                        {post.archivedAt && (
                          <span className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-medium text-slate-600">Archived</span>
                        )}
                        {badge && (
                          <span className={cn("rounded border px-1.5 py-0.5 font-medium", badge.className)}>{badge.label}</span>
                        )}
                        {livePosts.map((m) => (
                          <a
                            key={m.id}
                            href={m.postUrl || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`View on ${m.platform === "FACEBOOK" ? "Facebook" : m.platform === "INSTAGRAM" ? "Instagram" : "TikTok"}`}
                            aria-label={`View on ${m.platform === "FACEBOOK" ? "Facebook" : m.platform === "INSTAGRAM" ? "Instagram" : "TikTok"}`}
                            className="inline-flex rounded-full focus:outline-none focus:ring-2 focus:ring-primary/40"
                          >
                            <PlatformBadge platform={m.platform} />
                          </a>
                        ))}
                      </div>
                      <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-xs text-muted sm:line-clamp-3">{post.body}</p>
                      <p className="mt-1 truncate text-[11px] text-muted sm:text-xs">
                        {formatDateTime(post.createdAt)}
                        {job?.scheduledAt ? ` · Starts ${formatDateTime(job.scheduledAt)}` : ""}
                        {post.archivedAt ? ` · Archived ${formatDateTime(post.archivedAt)}` : ""}
                      </p>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={deleteTarget !== null}
        onClose={() => { if (!deleteBusy) { setDeleteTarget(null); setDeleteError("") } }}
        onConfirm={() => { void confirmDeletePost() }}
        title="Delete this post?"
        description="This removes the post and cancels its scheduled job. This cannot be undone."
        warningText={deleteError || undefined}
        confirmText="Delete post"
        variant="danger"
        isLoading={deleteBusy}
        itemTitle={deleteTarget ? (deleteTarget.label || "Post") : undefined}
        itemSubtitle={deleteTarget ? `Created ${formatDateTime(deleteTarget.createdAt)}` : undefined}
        itemIcon={<Trash2 size={16} />}
      />
    </div>
  )
}
