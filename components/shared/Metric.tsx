"use client"

interface MetricProps {
  label: string
  value: string | number | null | undefined
}

export function Metric({ label, value }: MetricProps) {
  const displayValue = value == null ? "—" : String(value)
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-muted">{label}</p>
      <p className="break-words font-semibold text-foreground tabular-nums">{displayValue}</p>
    </div>
  )
}