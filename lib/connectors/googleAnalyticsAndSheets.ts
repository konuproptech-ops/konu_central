import crypto from "crypto";
import type { LandingPageMetric } from "@/types";

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
}

function parseServiceAccount(): ServiceAccountCreds | null {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccountCreds>;
    if (parsed.client_email && parsed.private_key) {
      return {
        client_email: parsed.client_email,
        private_key: parsed.private_key.replace(/\\n/g, "\n"),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function getGa4MissingEnv(): string[] {
  const missing: string[] = [];
  if (!parseServiceAccount()) missing.push("GOOGLE_SERVICE_ACCOUNT_JSON");
  if (!process.env.GA4_PROPERTY_ID?.trim()) missing.push("GA4_PROPERTY_ID");
  return missing;
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGoogleServiceToken(scope: string): Promise<string> {
  const creds = parseServiceAccount();
  if (!creds) throw new Error("Missing or invalid GOOGLE_SERVICE_ACCOUNT_JSON");

  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64Url(
    JSON.stringify({
      iss: creds.client_email,
      scope,
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    }),
  );

  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const signature = base64Url(signer.sign(creds.private_key));
  const jwt = `${header}.${claim}.${signature}`;

  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: jwt,
  });

  const tokenUrl = "https://oauth2.googleapis.com/token";
  console.log("[GA4] Fetching URL:", tokenUrl, "(POST Google Service Account JWT token)");
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[GA4] Response:", tokenUrl, "status=", res.status, "ok=", res.ok);

  if (!res.ok) throw new Error(`Google Service Account auth failed (${res.status})`);
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new Error("No access_token returned for Google Service Account");
  return json.access_token;
}

export async function testGa4Connection() {
  const missing = getGa4MissingEnv();
  if (missing.length > 0) return { ok: false, missingEnvVars: missing, error: `Missing: ${missing.join(", ")}` };

  const creds = parseServiceAccount();
  const token = await getGoogleServiceToken("https://www.googleapis.com/auth/analytics.readonly");
  const propId = process.env.GA4_PROPERTY_ID!.trim();
  const reportUrl = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propId)}:runReport`;
  console.log("[GA4] Fetching test report URL:", reportUrl);
  const res = await fetch(reportUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      dateRanges: [{ startDate: "7daysAgo", endDate: "today" }],
      metrics: [{ name: "sessions" }],
      limit: 1,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[GA4] Test report response:", reportUrl, "status=", res.status, "ok=", res.ok);
  if (!res.ok) {
    let detail = "";
    try {
      const errJson = (await res.json()) as { error?: { message?: string; status?: string } };
      detail = errJson.error?.message ? ` — ${errJson.error.message}` : "";
    } catch {
      // ignore parse errors
    }
    const hint = res.status === 403 && creds?.client_email
      ? ` (Verify Analytics Data API is enabled and ${creds.client_email} has Viewer access on GA4 property ${propId})`
      : "";
    return {
      ok: false,
      missingEnvVars: [],
      error: `GA4 Data API returned ${res.status}${detail}${hint}`,
      serviceAccountEmail: creds?.client_email,
    };
  }
  return { ok: true, missingEnvVars: [], error: null, serviceAccountEmail: creds?.client_email };
}

export async function fetchGa4LandingPages(fromIso: string, toIso: string): Promise<LandingPageMetric[]> {
  const token = await getGoogleServiceToken("https://www.googleapis.com/auth/analytics.readonly");
  const propId = process.env.GA4_PROPERTY_ID!.trim();

  const reportUrl = `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propId)}:runReport`;
  console.log("[GA4] Fetching landing pages URL:", reportUrl, `(${fromIso.slice(0, 10)} to ${toIso.slice(0, 10)})`);
  const res = await fetch(reportUrl, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      dateRanges: [{ startDate: fromIso.slice(0, 10), endDate: toIso.slice(0, 10) }],
      dimensions: [{ name: "landingPage" }],
      metrics: [{ name: "sessions" }, { name: "engagedSessions" }, { name: "conversions" }],
      limit: 15,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[GA4] Landing pages response:", reportUrl, "status=", res.status, "ok=", res.ok);

  if (!res.ok) {
    let detail = "";
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      detail = errJson.error?.message ? `: ${errJson.error.message}` : "";
    } catch {
      // ignore
    }
    throw new Error(`GA4 runReport failed (${res.status})${detail}`);
  }
  const data = (await res.json()) as {
    rows?: Array<{
      dimensionValues: Array<{ value: string }>;
      metricValues: Array<{ value: string }>;
    }>;
  };

  return (data.rows || []).map((r) => {
    const sessions = Number(r.metricValues[0]?.value || 0);
    const engagedSessions = Number(r.metricValues[1]?.value || 0);
    const formSubmits = Number(r.metricValues[2]?.value || 0);
    return {
      path: r.dimensionValues[0]?.value || "/",
      sessions,
      engagedSessions,
      formSubmits,
      conversionRate: engagedSessions > 0 ? Number(((formSubmits / engagedSessions) * 100).toFixed(2)) : 0,
    };
  });
}
