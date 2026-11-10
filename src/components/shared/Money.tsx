'use client'
export function Money({ minor, currency = 'INR' }: { minor?: number | null; currency?: string }) {
  if (!minor && minor !== 0) return '—'
  const major = minor / 100
  const formatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 })
  return formatter.format(major)
}
