export function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="border rounded-lg p-4" style={{backgroundColor:'var(--surface)', borderColor:'var(--border)'}}>
      <div className="text-sm text-[var(--muted)]">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  )
}
