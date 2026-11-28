import type { CampaignSpend, PlatformDiagnostic } from "@/types";

function getGoogleAdsConfig() {
  const developerToken = process.env.GOOGLE_ADS_DEVELOPER_TOKEN?.trim() || "";
  const clientId = process.env.GOOGLE_ADS_CLIENT_ID?.trim() || "";
  const clientSecret = process.env.GOOGLE_ADS_CLIENT_SECRET?.trim() || "";
  const refreshToken = process.env.GOOGLE_ADS_REFRESH_TOKEN?.trim() || "";
  const customerId = (process.env.GOOGLE_ADS_CUSTOMER_ID?.trim() || "").replace(/-/g, "");
  const loginCustomerId = (process.env.GOOGLE_ADS_LOGIN_CUSTOMER_ID?.trim() || "").replace(/-/g, "");

  const missing: string[] = [];
  if (!developerToken) missing.push("GOOGLE_ADS_DEVELOPER_TOKEN");
  if (!clientId) missing.push("GOOGLE_ADS_CLIENT_ID");
  if (!clientSecret) missing.push("GOOGLE_ADS_CLIENT_SECRET");
  if (!refreshToken) missing.push("GOOGLE_ADS_REFRESH_TOKEN");
  if (!customerId) missing.push("GOOGLE_ADS_CUSTOMER_ID");

  return { developerToken, clientId, clientSecret, refreshToken, customerId, loginCustomerId, missing };
}

export function getGoogleAdsMissingEnv(): string[] {
  return getGoogleAdsConfig().missing;
}

async function getGoogleAdsAccessToken() {
  const cfg = getGoogleAdsConfig();
  const body = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    refresh_token: cfg.refreshToken,
    grant_type: "refresh_token",
  });
  const tokenUrl = "https://oauth2.googleapis.com/token";
  console.log("[Google Ads] Fetching URL:", tokenUrl, "(POST OAuth token refresh)");
  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[Google Ads] Response:", tokenUrl, "status=", res.status, "ok=", res.ok);
  if (!res.ok) throw new Error(`Google OAuth token exchange failed (${res.status})`);
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new Error("Google OAuth did not return access_token");
  return json.access_token;
}

export async function testGoogleAdsConnection() {
  const cfg = getGoogleAdsConfig();
  if (cfg.missing.length > 0) {
    return { ok: false, missingEnvVars: cfg.missing, error: `Missing: ${cfg.missing.join(", ")}` };
  }
  const token = await getGoogleAdsAccessToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "developer-token": cfg.developerToken,
    "Content-Type": "application/json",
  };
  if (cfg.loginCustomerId) headers["login-customer-id"] = cfg.loginCustomerId;

  const searchUrl = `https://googleads.googleapis.com/v17/customers/${encodeURIComponent(cfg.customerId)}/googleAds:search`;
  console.log("[Google Ads] Fetching test URL:", searchUrl);
  const res = await fetch(searchUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({ query: "SELECT customer.id, customer.descriptive_name FROM customer LIMIT 1" }),
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[Google Ads] Test response:", searchUrl, "status=", res.status, "ok=", res.ok);
  if (!res.ok) throw new Error(`Google Ads API returned ${res.status}`);
  return { ok: true, missingEnvVars: [], error: null };
}

export async function fetchGoogleAdsCampaigns(fromIso: string, toIso: string): Promise<{
  campaigns: CampaignSpend[];
  diagnostic: PlatformDiagnostic | null;
}> {
  const cfg = getGoogleAdsConfig();
  const token = await getGoogleAdsAccessToken();
  const since = fromIso.slice(0, 10);
  const until = toIso.slice(0, 10);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    "developer-token": cfg.developerToken,
    "Content-Type": "application/json",
  };
  if (cfg.loginCustomerId) headers["login-customer-id"] = cfg.loginCustomerId;

  const query = `
    SELECT
      campaign.id,
      campaign.name,
      metrics.cost_micros,
      metrics.impressions,
      metrics.clicks,
      metrics.ctr,
      metrics.average_cpm,
      metrics.conversions
    FROM campaign
    WHERE segments.date BETWEEN '${since}' AND '${until}'
      AND campaign.status != 'REMOVED'
  `;

  const searchUrl = `https://googleads.googleapis.com/v17/customers/${encodeURIComponent(cfg.customerId)}/googleAds:search`;
  console.log("[Google Ads] Fetching campaigns URL:", searchUrl, `(${since} to ${until})`);
  const res = await fetch(searchUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(12_000),
  });
  console.log("[Google Ads] Campaigns response:", searchUrl, "status=", res.status, "ok=", res.ok);

  if (!res.ok) throw new Error(`Google Ads GAQL failed (${res.status})`);
  const data = (await res.json()) as {
    results?: Array<{
      campaign: { id: string; name: string };
      metrics: {
        costMicros?: string;
        impressions?: string;
        clicks?: string;
        ctr?: number;
        averageCpm?: number;
        conversions?: number;
      };
    }>;
  };

  let totalImp = 0;
  let totalClicks = 0;
  let totalSpend = 0;

  const campaigns: CampaignSpend[] = (data.results || []).map((r) => {
    const spend = Math.round(Number(r.metrics.costMicros || 0) / 1_000_000);
    const impressions = Number(r.metrics.impressions || 0);
    const clicks = Number(r.metrics.clicks || 0);
    const leads = Math.round(Number(r.metrics.conversions || 0));

    totalImp += impressions;
    totalClicks += clicks;
    totalSpend += spend;

    return {
      campaignId: String(r.campaign.id),
      campaignName: r.campaign.name,
      platform: "Google Ads",
      spend,
      gstAmount: Math.round(spend * 0.18),
      impressions,
      clicks,
      ctr: Number(((r.metrics.ctr || 0) * 100).toFixed(2)),
      cpm: Math.round(Number(r.metrics.averageCpm || 0) / 1_000_000),
      leads,
      qualifiedLeads: 0,
      siteVisits: 0,
      bookings: 0,
      cpl: leads > 0 ? Math.round(spend / leads) : 0,
      cpql: 0,
      date: until,
      isMock: false,
    };
  });

  const diagnostic: PlatformDiagnostic | null = campaigns.length > 0
    ? {
        platform: "Google Ads",
        impressions: totalImp,
        clicks: totalClicks,
        ctr: totalImp > 0 ? Number(((totalClicks / totalImp) * 100).toFixed(2)) : 0,
        cpm: totalImp > 0 ? Math.round((totalSpend / totalImp) * 1000) : 0,
        frequency: null,
        reach: 0,
        saves: 0,
        shares: 0,
        profileVisits: 0,
        isMock: false,
      }
    : null;

  return { campaigns, diagnostic };
}
