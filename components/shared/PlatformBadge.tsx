"use client"

import { Facebook, Instagram, TikTok } from "@/components/ui/icons"
import { cn } from "@/lib/utils"

interface PlatformBadgeProps {
  platform: string
  className?: string
}

/** Small round platform mark. Use it on thumbnails and in compact lists. */
export function PlatformBadge({ platform, className }: PlatformBadgeProps) {
  const p = platform?.toUpperCase()
  const style =
    p === "FACEBOOK"
      ? "bg-[#1877F2] text-white"
      : p === "INSTAGRAM"
        ? "bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white"
        : p === "TIKTOK"
          ? "bg-slate-900 text-white"
          : "bg-muted/15 text-muted"
  const Icon = p === "FACEBOOK" ? Facebook : p === "INSTAGRAM" ? Instagram : p === "TIKTOK" ? TikTok : null
  return (
    <span
      className={cn(
        "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ring-2 ring-card",
        style,
        className
      )}
      title={p === "FACEBOOK" ? "Facebook" : p === "INSTAGRAM" ? "Instagram" : p === "TIKTOK" ? "TikTok" : platform}
    >
      {Icon ? <Icon size={11} /> : <span className="text-[9px] font-bold">{platform?.slice(0, 1) || "?"}</span>}
    </span>
  )
}
