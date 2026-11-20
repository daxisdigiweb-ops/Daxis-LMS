import { createHmac, timingSafeEqual } from 'crypto'
import type {
  CallbackVerifyInput,
  CreateGatewayOrderInput,
  GatewayOrder,
  GatewayOrderInfo,
  PaymentAdapter,
  WebhookVerifyResult,
} from '../types'

const API = 'https://api.razorpay.com/v1'

function authHeader(keyId: string, keySecret: string) {
  return 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64')
}

function hmacHex(data: string, secret: string) {
  return createHmac('sha256', secret).update(data).digest('hex')
}

function safeEqual(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false
  try {
    return timingSafeEqual(Buffer.from(a), Buffer.from(b))
  } catch {
    return false
  }
}

export const razorpayAdapter: PaymentAdapter = {
  provider: 'razorpay',

  async createGatewayOrder(input: CreateGatewayOrderInput): Promise<GatewayOrder> {
    const res = await fetch(`${API}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: authHeader(input.keyId, input.keySecret) },
      body: JSON.stringify({
        amount: input.amountMinor,
        currency: input.currency,
        receipt: input.receipt,
        notes: input.notes || {},
      }),
    })
    const json: any = await res.json().catch(() => null)
    if (!res.ok || !json?.id) {
      throw new Error(json?.error?.description || `Razorpay order creation failed (${res.status})`)
    }
    return { gatewayOrderId: json.id, publicKeyId: input.keyId, raw: json }
  },

  async fetchGatewayOrder(keyId: string, keySecret: string, gatewayOrderId: string): Promise<GatewayOrderInfo | null> {
    const res = await fetch(`${API}/orders/${encodeURIComponent(gatewayOrderId)}`, {
      headers: { Authorization: authHeader(keyId, keySecret) },
    })
    if (!res.ok) return null
    const json: any = await res.json().catch(() => null)
    if (!json) return null
    return { receipt: json.receipt ?? null, notes: json.notes || {}, status: json.status }
  },

  verifyWebhook(rawBody: string, signature: string | null, webhookSecret: string): WebhookVerifyResult {
    if (!signature || !webhookSecret) return { valid: false }
    if (!safeEqual(hmacHex(rawBody, webhookSecret), signature)) return { valid: false }
    try {
      const parsed = JSON.parse(rawBody)
      const entity = parsed?.payload?.payment?.entity
      return {
        valid: true,
        event: parsed?.event,
        gatewayOrderId: entity?.order_id ?? null,
        notes: entity?.notes || {},
      }
    } catch {
      return { valid: false }
    }
  },

  async verifyCallback(input: CallbackVerifyInput): Promise<boolean> {
    const expected = hmacHex(`${input.gatewayOrderId}|${input.gatewayPaymentId}`, input.keySecret)
    return safeEqual(expected, input.signature)
  },
}
