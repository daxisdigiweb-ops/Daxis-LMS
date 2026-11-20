export type ProviderId = 'razorpay' | 'cashfree' | 'easebuzz'

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  razorpay: 'Razorpay',
  cashfree: 'Cashfree',
  easebuzz: 'Easebuzz',
}

export interface CreateGatewayOrderInput {
  amountMinor: number
  currency: string
  receipt: string
  notes?: Record<string, string>
  keyId: string
  keySecret: string
}

export interface GatewayOrder {
  gatewayOrderId: string
  publicKeyId?: string
  raw?: unknown
}

export interface GatewayOrderInfo {
  receipt: string | null
  notes: Record<string, string>
  status?: string
}

export interface WebhookVerifyResult {
  valid: boolean
  event?: string
  gatewayOrderId?: string | null
  notes?: Record<string, string>
}

export interface CallbackVerifyInput {
  gatewayOrderId: string
  gatewayPaymentId: string
  signature: string
  keyId: string
  keySecret: string
}

export interface PaymentAdapter {
  provider: ProviderId
  createGatewayOrder(input: CreateGatewayOrderInput): Promise<GatewayOrder>
  fetchGatewayOrder(keyId: string, keySecret: string, gatewayOrderId: string): Promise<GatewayOrderInfo | null>
  verifyWebhook(rawBody: string, signature: string | null, webhookSecret: string): WebhookVerifyResult
  verifyCallback(input: CallbackVerifyInput): Promise<boolean>
}
