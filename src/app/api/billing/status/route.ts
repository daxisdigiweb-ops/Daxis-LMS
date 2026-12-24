import { answer, billingMode, canPay, requireBillingAdmin, syncTenant } from '@/lib/billing/platform'

export const runtime = 'nodejs'

/** Refreshes this institute's billing from the gateway and says whether it can pay online. */
export async function POST(req: Request) {
  return answer(async () => {
    const { tenantId = '' } = await req.json().catch(() => ({}))
    const { admin, isSuper } = await requireBillingAdmin(req, String(tenantId))
    const mode = billingMode()
    let fresh = true
    // The page still shows what we last knew when the gateway is unreachable.
    await syncTenant(admin, String(tenantId)).catch((e) => {
      fresh = false
      console.error('[billing] refresh failed', { error: e?.message })
    })
    return { canPay: canPay(mode, isSuper), testMode: mode === 'test' && isSuper, fresh }
  })
}
