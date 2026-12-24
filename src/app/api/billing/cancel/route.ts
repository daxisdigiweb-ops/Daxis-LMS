import { answer, BillingError, billingMode, requireBillingAdmin, stopAutoPay } from '@/lib/billing/platform'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  return answer(async () => {
    const { tenantId = '' } = await req.json().catch(() => ({}))
    const { admin } = await requireBillingAdmin(req, String(tenantId))
    const mode = billingMode()
    if (!mode) throw new BillingError('Online billing is not set up yet.', 503)
    await stopAutoPay(admin, mode, String(tenantId))
    return { ok: true }
  })
}
