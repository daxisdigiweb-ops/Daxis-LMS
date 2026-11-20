import type { PaymentAdapter, ProviderId } from './types'
import { razorpayAdapter } from './providers/razorpay'
import { cashfreeAdapter } from './providers/cashfree'
import { easebuzzAdapter } from './providers/easebuzz'

const adapters: Record<ProviderId, PaymentAdapter> = {
  razorpay: razorpayAdapter,
  cashfree: cashfreeAdapter,
  easebuzz: easebuzzAdapter,
}

export function getAdapter(provider: string): PaymentAdapter | null {
  return (adapters as Record<string, PaymentAdapter>)[provider] || null
}
