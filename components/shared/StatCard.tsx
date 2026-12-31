"use client"

import { compactNumber } from "@/lib/format"

interface StatCardProps {
  label: string
  value: string | number
  icon?: React.ReactNode
  hint?: string
}

export function StatCard({ label, value, icon, hint }: StatCardProps) {
  const displayValue = typeof value === "number" ? compactNumber(value) : value
  return (
    <div className="rounded-xl border border-border bg-card p-2.5 shadow-sm sm:p-4">
      <div className="flex items-center justify-between gap-1.5 sm:gap-2">
        <p className="truncate text-[10px] font-medium uppercase tracking-wide text-muted sm:text-[11px]">{label}</p>
        {icon && <span className="hidden shrink-0 text-muted/70 sm:inline-flex">{icon}</span>}
      </div>
      <p className="mt-0.5 break-words text-base font-bold leading-tight text-foreground tabular-nums sm:mt-1 sm:text-lg" title={String(displayValue)}>
        {displayValue}
      </p>
      {hint && <p className="mt-0.5 text-[11px] text-muted">{hint}</p>}
    </div>
  )
}
