"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { api } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { absUpload } from "@/lib/img"
import { AlertCircle, CheckCircle2, Clock, ExternalLink, Loader2, RefreshCw } from "@/components/ui/icons"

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
  const fileRef = useRef<HTMLInputElement>(null)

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
    if (platforms.length === 0) {
      setMessage({ type: "error", text: "Pick at least one platform." })
      return
    }
    if ((platforms.includes("INSTAGRAM") || platforms.includes("TIKTOK")) && images.length === 0) {
      setMessage({ type: "error", text: "Instagram and TikTok posts need at least one photo." })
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
      setLabel("")
      setBody("")
      setImages([])
      setLink("")
      setWhen("")
      setTemplateId("")
      setTemplateValues({})
      await fetchAll(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not create the post." })
    } finally {
      setSaving(false)
    }
  }

  async function deletePost(post: FreePost) {
    if (!window.confirm("Delete this post? It has not gone out yet.")) return
    try {
      const { error: err } = await api.delete<{ success: boolean }>(`/api/admin/social/posts/${post.id}`)
      if (err) throw new Error(err)
      await fetchAll(true)
    } catch (e: unknown) {
      setMessage({ type: "error", text: e instanceof Error ? e.message : "Could not delete the post." })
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Social Posts</h1>
          <p className="mt-1 text-sm text-muted">
            Write a post that is not a listing, add photos, pick platforms, and post now or schedule it.
          </p>
        </div>
        <button
          type="button"
          onClick={() => { void fetchAll() }}
          className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground hover:bg-gray-50 transition-all"
        >
          <RefreshCw size={15} />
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
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-auto text-xs font-medium underline">Dismiss</button>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Composer */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-4">
        <p className="text-sm font-semibold text-foreground">New post</p>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-muted">
            Internal name (optional)
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              maxLength={120}
              placeholder="For example: November tips"
              className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </label>
          <label className="text-xs text-muted">
            Start with a template
            <select
              value={templateId}
              onChange={(e) => { setTemplateId(e.target.value); setTemplateValues({}) }}
              className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
            >
              <option value="">No template</option>
              {TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </label>
        </div>

        {template && (
          <div className="rounded-lg border border-dashed border-border p-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {template.fields.map((field) => (
                <label key={field.key} className="text-xs text-muted">
                  {field.label}
                  <input
                    value={templateValues[field.key] || ""}
                    onChange={(e) => setTemplateValues((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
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
            className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
          />
          <span className="mt-1 block text-[11px] text-muted">{body.length} / 4000</span>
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
          <p className="text-xs text-muted">Photos (Instagram and TikTok need at least one)</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {images.map((img) => (
              <div key={img} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={absUpload(img)} alt="Post photo" className="h-16 w-16 rounded-lg object-cover bg-muted/10" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((x) => x !== img))}
                  aria-label="Remove photo"
                  className="absolute -right-1 -top-1 rounded-full bg-black/70 px-1.5 text-[10px] text-white"
                >
                  ×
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

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-muted">
            Link (optional)
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="https://allpropertylink.com/..."
              className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </label>
          <label className="text-xs text-muted">
            Post now, or pick a start time (your local time; Kenya time for the office)
            <input
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">Platforms:</span>
          {PLATFORM_OPTIONS.map((opt) => {
            const disabled = opt.id === "TIKTOK" && !tiktokConnected
            const checked = platforms.includes(opt.id)
            return (
              <label
                key={opt.id}
                className={cn(
                  "flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs",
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { void submitPost() }}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : null}
            {when ? "Schedule post" : "Post now"}
          </button>
          <span className="text-[11px] text-muted">
            Facebook posts can be text only. Instagram and TikTok need photos.
          </span>
        </div>
      </div>

      {/* Scheduled and recent jobs */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <p className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Clock size={14} />
          Scheduled and recent posts
        </p>
        {jobs.length === 0 ? (
          <p className="text-sm text-muted">No posts yet.</p>
        ) : (
          <div className="space-y-2">
            {jobs.map((job) => {
              const badge = jobBadge(job.status)
              return (
                <div key={job.id} className="flex flex-wrap items-start gap-2 rounded-lg border border-border/70 px-3 py-2 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{job.propertyTitle}</p>
                    <p className="text-xs text-muted">
                      {platformNames(job.platforms)}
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
            })}
          </div>
        )}
      </div>

      {/* Free posts list */}
      {loading && posts.length === 0 ? (
        <div className="flex items-center justify-center rounded-xl border border-border bg-card py-16">
          <Loader2 size={24} className="animate-spin text-muted" />
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => {
            const job = post.shareJobs[0]
            const badge = job ? jobBadge(job.status) : null
            const livePosts = post.metaPosts.filter((m) => !m.deletedAt)
            return (
              <div key={post.id} className="rounded-xl border border-border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-start gap-3">
                  {post.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={absUpload(post.images[0])} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover bg-muted/10" />
                  ) : (
                    <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-muted/10 text-xs text-muted">
                      Text
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">{post.label || "Post"}</p>
                      {badge && (
                        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", badge.className)}>
                          {badge.label}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-muted">{post.body}</p>
                    <p className="mt-1 text-xs text-muted">
                      Created {formatDateTime(post.createdAt)}
                      {job?.scheduledAt ? ` · Starts ${formatDateTime(job.scheduledAt)}` : ""}
                    </p>
                    {livePosts.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {livePosts.map((m) => (
                          <a
                            key={m.id}
                            href={m.postUrl || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/5"
                          >
                            <ExternalLink size={11} />
                            {m.platform === "FACEBOOK" ? "Facebook" : m.platform === "INSTAGRAM" ? "Instagram" : "TikTok"}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                  {post.metaPosts.length === 0 && (
                    <button
                      type="button"
                      onClick={() => { void deletePost(post) }}
                      className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
