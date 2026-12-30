export function money(value: number, currency: string): string {
  const amount = Number.isFinite(value) ? value : 0
  const cur = (currency || "KES").toUpperCase()
  try {
    // Always show the full value, with both cents digits. No rounding away
    // small amounts and no short forms like 1.2K.
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: cur,
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    }).format(amount)
  } catch {
    return `${cur} ${amount.toFixed(2)}`
  }
}

export function compactNumber(value: number | null): string {
  if (value == null) return "—"
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 10_000) return `${(value / 1_000).toFixed(1)}K`
  return new Intl.NumberFormat("en-KE").format(Math.round(value))
}
