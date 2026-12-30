"use client"

import { compactNumber } from "@/lib/format"

interface StatCardProps {
  label: string
  value: string | number
  icon?: React.ReactNode
}

export function StatCard({ label, value, icon }: StatCardProps) {
  const displayValue = typeof value === "number" ? compactNumber(value) : value
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 break-words text-lg font-bold leading-tight text-foreground tabular-nums" title={String(displayValue)}>
        {displayValue}
      </p>
    </div>
  )
}