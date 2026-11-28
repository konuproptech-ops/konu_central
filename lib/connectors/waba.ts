import crypto from "crypto";

export function getWabaMissingEnv(): string[] {
  const missing: string[] = [];
  if (!process.env.WABA_PHONE_NUMBER_ID?.trim()) missing.push("WABA_PHONE_NUMBER_ID");
  if (!process.env.WABA_ACCESS_TOKEN?.trim()) missing.push("WABA_ACCESS_TOKEN");
  if (!process.env.WABA_WEBHOOK_VERIFY_TOKEN?.trim()) missing.push("WABA_WEBHOOK_VERIFY_TOKEN");
  return missing;
}

export async function testWabaConnection() {
  const missing = getWabaMissingEnv();
  if (missing.length > 0) {
    return { ok: false, missingEnvVars: missing, error: `Missing: ${missing.join(", ")}` };
  }

  const phoneId = process.env.WABA_PHONE_NUMBER_ID!.trim();
  const token = process.env.WABA_ACCESS_TOKEN!.trim();

  const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}?fields=verified_name,display_phone_number`;
  console.log("[WhatsApp WABA] Fetching URL:", url);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[WhatsApp WABA] Response:", url, "status=", res.status, "ok=", res.ok);
  if (!res.ok) throw new Error(`WhatsApp Cloud API returned ${res.status}`);
  return { ok: true, missingEnvVars: [], error: null };
}

export function verifyMetaWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env.META_APP_SECRET?.trim();
  if (!secret) return true; // Only enforce HMAC when META_APP_SECRET is configured
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;

  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}
