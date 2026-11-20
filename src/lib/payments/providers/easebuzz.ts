import type {
  CallbackVerifyInput,
  CreateGatewayOrderInput,
  GatewayOrder,
  GatewayOrderInfo,
  PaymentAdapter,
  WebhookVerifyResult,
} from '../types'

export const easebuzzAdapter: PaymentAdapter = {
  provider: 'easebuzz',

  async createGatewayOrder(_input: CreateGatewayOrderInput): Promise<GatewayOrder> {
    throw new Error('Easebuzz payments are not wired yet — scaffold only.')
  },

  async fetchGatewayOrder(_keyId: string, _keySecret: string, _gatewayOrderId: string): Promise<GatewayOrderInfo | null> {
    throw new Error('Easebuzz payments are not wired yet — scaffold only.')
  },

  verifyWebhook(_rawBody: string, _signature: string | null, _webhookSecret: string): WebhookVerifyResult {
    return { valid: false }
  },

  async verifyCallback(_input: CallbackVerifyInput): Promise<boolean> {
    throw new Error('Easebuzz payments are not wired yet — scaffold only.')
  },
}
