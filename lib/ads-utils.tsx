import { cn } from "./utils"
import { AlertCircle, CheckCircle2 } from "@/components/ui/icons"

export function isoDaysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")
  return `${y}-${m}-${day}`
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

export function postPlatformLabel(platform: string): string {
  const p = platform?.toUpperCase()
  if (p === "FACEBOOK") return "Facebook"
  if (p === "INSTAGRAM") return "Instagram"
  if (p === "TIKTOK") return "TikTok"
  return p || "Post"
}

export function postPlatformMeta(platform: string): { label: string; className: string } {
  const label = postPlatformLabel(platform)
  const p = platform?.toUpperCase()
  const className =
    p === "FACEBOOK"
      ? "border-blue-200 bg-blue-50 text-blue-700"
      : p === "INSTAGRAM"
        ? "border-pink-200 bg-pink-50 text-pink-700"
        : p === "TIKTOK"
          ? "border-slate-200 bg-slate-50 text-slate-700"
          : "border-border bg-muted/10 text-muted"
  return { label, className }
}

export function campaignStatusMeta(effective: string): { label: string; className: string } {
  const s = (effective || "").toUpperCase()
  if (s === "ACTIVE") return { label: "Active", className: "border-emerald-200 bg-emerald-50 text-emerald-700" }
  if (s.includes("PAUSED")) return { label: "Paused", className: "border-amber-200 bg-amber-50 text-amber-700" }
  if (s === "DISAPPROVED" || s.includes("REJECTED")) return { label: "Rejected", className: "border-red-200 bg-red-50 text-red-700" }
  if (s === "PENDING_REVIEW" || s === "IN_PROCESS") return { label: "In review", className: "border-blue-200 bg-blue-50 text-blue-700" }
  if (!s) return { label: "Unknown", className: "border-border bg-muted/10 text-muted" }
  const pretty = s.replace(/_/g, " ").toLowerCase()
  return { label: pretty.charAt(0).toUpperCase() + pretty.slice(1), className: "border-border bg-muted/10 text-muted" }
}

export function boostJobStatusMeta(status: string): { label: string; className: string } {
  const s = (status || "").toLowerCase()
  if (s === "done") return { label: "Started", className: "border-emerald-200 bg-emerald-50 text-emerald-700" }
  if (s === "failed") return { label: "Failed", className: "border-red-200 bg-red-50 text-red-700" }
  return { label: "Creating…", className: "border-blue-200 bg-blue-50 text-blue-700" }
}

export function messageBanner({ type, text, onDismiss }: { type: "success" | "error"; text: string; onDismiss: () => void }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm",
        type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-red-200 bg-red-50 text-red-700"
      )}
    >
      {type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
      <span>{text}</span>
      <button onClick={onDismiss} className="ml-auto text-xs font-medium underline">Dismiss</button>
    </div>
  )
}

export function errorBanner({ error, onDismiss, extra }: { error: string; onDismiss: () => void; extra?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <AlertCircle size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <span className="break-words">{error}</span>
        {extra}
      </div>
      <button onClick={onDismiss} className="ml-auto shrink-0 text-xs font-medium underline">Dismiss</button>
    </div>
  )
}

export function loadingSpinner() {
  return (
    <div className="flex items-center justify-center rounded-xl border border-border bg-card py-20">
      <span className="animate-spin text-muted" style={{ width: 24, height: 24, border: "2px solid currentColor", borderRightColor: "transparent", borderRadius: "50%" }} />
    </div>
  )
}

export function emptyState({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
      <div className="mx-auto mb-3 text-muted/40" style={{ width: 36, height: 36 }}>{icon}</div>
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </div>
  )
}

export function sourceLabel(source: string): string {
  const labels: Record<string, string> = {
    PHONE: "Call",
    WHATSAPP: "WhatsApp",
    EMAIL: "Email",
    CONTACT: "Contact",
    DETAIL: "Detail",
    UNKNOWN: "Other",
  }
  return labels[source] || source
}
