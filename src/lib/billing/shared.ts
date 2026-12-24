/** Plan prices are stored without GST. Institutes pay the plan price plus 18%. */
export const GST_PERCENT = 18

export function withGst(baseMinor: number) {
  const gstMinor = Math.round((baseMinor * GST_PERCENT) / 100)
  return { baseMinor, gstMinor, totalMinor: baseMinor + gstMinor }
}

export function rupees(minor: number | null | undefined): string {
  const value = (minor || 0) / 100
  return `₹${value.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2 })}`
}

/** Auto-pay is set up and will charge (or is retrying) this institute. */
export const LIVE_STATUSES = ['authenticated', 'active', 'pending']
