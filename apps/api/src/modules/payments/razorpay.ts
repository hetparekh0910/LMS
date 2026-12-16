import crypto from "crypto";

// Checkout: payload = `${orderId}|${paymentId}` with the key secret.
// Webhook: payload = the raw request body with the webhook secret.
export function verifySignature(payload: string, signature: string, secret: string) {
  const expected = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function splitRevenue(amount: number, platformPercent: number) {
  const platformFee = Math.round((amount * platformPercent) / 100);
  return { platformFee, net: amount - platformFee };
}