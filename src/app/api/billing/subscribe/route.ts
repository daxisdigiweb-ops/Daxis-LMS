import { answer, BillingError, billingMode, canPay, publicKeyId, requireBillingAdmin, startSubscription } from '@/lib/billing/platform'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  return answer(async () => {
    const { tenantId = '', planId = '' } = await req.json().catch(() => ({}))
    const { user, admin, isSuper } = await requireBillingAdmin(req, String(tenantId))
    const mode = billingMode()
    if (!mode || !canPay(mode, isSuper)) throw new BillingError('Online payment opens soon. Please contact D-Axis to pay.', 503)
    const started = await startSubscription(admin, mode, String(tenantId), String(planId), user.id)
    return { ...started, keyId: publicKeyId(), email: user.email || '' }
  })
}
