"use client"

import { AlertCircle, Loader2, Trash2, X } from "@/components/ui/icons"
import { cn } from "@/lib/utils"
import { formatDate, postPlatformLabel } from "@/lib/ads-utils"

interface ConfirmModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  warningText?: string
  confirmText?: string
  cancelText?: string
  variant?: "danger" | "primary"
  isLoading?: boolean
  itemTitle?: string
  itemSubtitle?: string
  itemIcon?: React.ReactNode
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  warningText,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "primary",
  isLoading = false,
  itemTitle,
  itemSubtitle,
  itemIcon,
}: ConfirmModalProps) {
  if (!isOpen) return null

  const confirmClass = variant === "danger"
    ? "inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
    : "inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-50"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={() => { if (!isLoading) onClose() }}>
      <div
        className="w-full max-w-sm rounded-xl border border-border bg-card p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          {itemIcon ? (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
              {itemIcon}
            </span>
          ) : null}
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            {itemTitle && (
              <p className="mt-1 line-clamp-2 text-sm text-muted">{itemTitle}</p>
            )}
            {itemSubtitle && (
              <p className="mt-0.5 text-xs text-muted">{itemSubtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="ml-auto rounded-lg p-1 text-muted hover:bg-gray-100"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <p className="mt-3 text-sm text-muted">{description}</p>

        {warningText && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {warningText}
          </p>
        )}

        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-gray-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={() => { void onConfirm() }}
            disabled={isLoading}
            className={cn(confirmClass, isLoading && "cursor-wait")}
          >
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            {isLoading ? "Working…" : confirmText}
          </button>
        </div>
      </div>
    </div>
  )
}