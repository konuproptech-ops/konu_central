import type { CampaignSpend, PlatformDiagnostic } from "@/types";

function getMetaConfig() {
  const token = process.env.META_ACCESS_TOKEN?.trim() || "";
  const adAccountId = process.env.META_AD_ACCOUNT_ID?.trim() || "";
  const apiVersion = process.env.META_API_VERSION?.trim() || "v21.0";

  const missing: string[] = [];
  if (!token) missing.push("META_ACCESS_TOKEN");
  if (!adAccountId) missing.push("META_AD_ACCOUNT_ID");

  return { token, adAccountId, apiVersion, missing };
}

export function getMetaMissingEnv(): string[] {
  return getMetaConfig().missing;
}

export async function testMetaConnection() {
  const cfg = getMetaConfig();
  if (cfg.missing.length > 0) {
    return { ok: false, missingEnvVars: cfg.missing, error: `Missing: ${cfg.missing.join(", ")}` };
  }

  const normalizedAcc = cfg.adAccountId.startsWith("act_") ? cfg.adAccountId : `act_${cfg.adAccountId}`;
  const url = `https://graph.facebook.com/${encodeURIComponent(cfg.apiVersion)}/${encodeURIComponent(normalizedAcc)}?fields=id,name,currency,account_status`;
  console.log("[Meta Ads] Fetching URL:", url);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${cfg.token}` },
    signal: AbortSignal.timeout(10_000),
  });
  console.log("[Meta Ads] Response:", url, "status=", res.status, "ok=", res.ok);

  if (!res.ok) {
    throw new Error(`Meta Graph API returned ${res.status}`);
  }
  const info = (await res.json()) as { id?: string; name?: string; currency?: string };

  let permissions: string[] = [];
  let organicPagesCount = 0;
  let igHandle: string | null = null;
  try {
    const permUrl = `https://graph.facebook.com/${encodeURIComponent(cfg.apiVersion)}/me/permissions`;
    const pagesUrl = `https://graph.facebook.com/${encodeURIComponent(cfg.apiVersion)}/me/accounts?fields=id,name,instagram_business_account{id,username}`;
    console.log("[Meta Ads] Fetching URL:", permUrl);
    console.log("[Meta Ads] Fetching URL:", pagesUrl);
    const [permRes, pageRes] = await Promise.all([
      fetch(permUrl, {
        headers: { Authorization: `Bearer ${cfg.token}` },
        signal: AbortSignal.timeout(6_000),
      }),
      fetch(pagesUrl, {
        headers: { Authorization: `Bearer ${cfg.token}` },
        signal: AbortSignal.timeout(6_000),
      }),
    ]);
    console.log("[Meta Ads] Response permissions status=", permRes.status, "| accounts status=", pageRes.status);
    if (permRes.ok) {
      const pJson = (await permRes.json()) as { data?: Array<{ permission: string; status: string }> };
      permissions = (pJson.data || []).filter((p) => p.status === "granted").map((p) => p.permission);
    }
    if (pageRes.ok) {
      const pgJson = (await pageRes.json()) as {
        data?: Array<{ id: string; name: string; instagram_business_account?: { id: string; username?: string } }>;
      };
      organicPagesCount = (pgJson.data || []).length;
      igHandle = pgJson.data?.find((p) => p.instagram_business_account?.username)?.instagram_business_account?.username || null;
    }
  } catch {
    // Non-blocking diagnostic check
  }

  return {
    ok: true,
    missingEnvVars: [],
    error: null,
    accountName: info.name,
    currency: info.currency,
    permissions,
    organicPagesCount,
    igHandle,
  };
}

function sumActions(actions: Array<{ action_type: string; value: string }> | undefined, types: string[]): number {
  if (!actions?.length) return 0;
  for (const t of types) {
    const found = actions.find((a) => a.action_type === t);
    if (found) return Number(found.value || 0);
  }
  return 0;
}

async function fetchMetaOrganicSummary(
  apiVersion: string,
  token: string,
  since: string,
  until: string,
): Promise<{
  organicEnabled: boolean;
  followers: number | null;
  profileVisits: number;
  organicReach: number;
  organicSaves: number;
  organicShares: number;
  organicInteractions: number;
}> {
  try {
    const accountsUrl = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/me/accounts?fields=id,name,followers_count,fan_count,instagram_business_account{id,username,followers_count}`;
    console.log("[Meta Organic] Fetching URL:", accountsUrl);
    const accRes = await fetch(accountsUrl, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(7_000),
    });
    console.log("[Meta Organic] Response:", accountsUrl, "status=", accRes.status, "ok=", accRes.ok);
    if (!accRes.ok) {
      return { organicEnabled: false, followers: null, profileVisits: 0, organicReach: 0, organicSaves: 0, organicShares: 0, organicInteractions: 0 };
    }

    const accJson = (await accRes.json()) as {
      data?: Array<{
        id: string;
        name: string;
        followers_count?: number;
        fan_count?: number;
        instagram_business_account?: { id: string; username?: string; followers_count?: number };
      }>;
    };

    const pages = accJson.data || [];
    if (pages.length === 0) {
      return { organicEnabled: false, followers: null, profileVisits: 0, organicReach: 0, organicSaves: 0, organicShares: 0, organicInteractions: 0 };
    }

    let followers = 0;
    let profileVisits = 0;
    let organicReach = 0;
    let organicSaves = 0;
    let organicShares = 0;
    let organicInteractions = 0;

    for (const p of pages) {
      followers += Number(p.followers_count || p.fan_count || 0);

      // Facebook Page organic insights (when pages_read_engagement is granted)
      try {
        const fbParams = new URLSearchParams({
          metric: "page_impressions_unique,page_post_engagements,page_views_total",
          period: "day",
          since,
          until,
        });
        const fbUrl = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(p.id)}/insights?${fbParams.toString()}`;
        console.log("[Meta Organic FB] Fetching URL:", fbUrl);
        const fbRes = await fetch(fbUrl, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(7_000),
        });
        console.log("[Meta Organic FB] Response:", fbUrl, "status=", fbRes.status);
        if (fbRes.ok) {
          const fbJson = (await fbRes.json()) as {
            data?: Array<{ name: string; values?: Array<{ value?: number }> }>;
          };
          for (const m of fbJson.data || []) {
            const val = (m.values || []).reduce((s, v) => s + Number(v.value || 0), 0);
            if (m.name === "page_impressions_unique") organicReach += val;
            else if (m.name === "page_post_engagements") organicInteractions += val;
            else if (m.name === "page_views_total") profileVisits += val;
          }
        }
      } catch {
        // FB Page insights optional
      }

      const ig = p.instagram_business_account;
      if (ig?.id) {
        followers += Number(ig.followers_count || 0);
        try {
          const igParams = new URLSearchParams({
            metric: "reach,profile_views,total_interactions,shares,saves",
            period: "day",
            metric_type: "total_value",
            since,
            until,
          });
          const igUrl = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(ig.id)}/insights?${igParams.toString()}`;
          console.log("[Meta Organic IG] Fetching URL:", igUrl);
          const igRes = await fetch(igUrl, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(7_000),
          });
          console.log("[Meta Organic IG] Response:", igUrl, "status=", igRes.status);
          if (igRes.ok) {
            const igJson = (await igRes.json()) as {
              data?: Array<{ name: string; total_value?: { value?: number }; values?: Array<{ value?: number }> }>;
            };
            for (const m of igJson.data || []) {
              const val =
                m.total_value?.value ??
                (m.values || []).reduce((s, v) => s + Number(v.value || 0), 0);
              if (m.name === "reach") organicReach += val;
              else if (m.name === "profile_views") profileVisits += val;
              else if (m.name === "shares") organicShares += val;
              else if (m.name === "saves") organicSaves += val;
              else if (m.name === "total_interactions") organicInteractions += val;
            }
          }
        } catch {
          // IG insights optional if permission absent
        }
      }
    }

    return {
      organicEnabled: true,
      followers: followers > 0 ? followers : null,
      profileVisits,
      organicReach,
      organicSaves,
      organicShares,
      organicInteractions,
    };
  } catch {
    return { organicEnabled: false, followers: null, profileVisits: 0, organicReach: 0, organicSaves: 0, organicShares: 0, organicInteractions: 0 };
  }
}

export async function fetchMetaCampaignInsights(fromIso: string, toIso: string): Promise<{
  campaigns: CampaignSpend[];
  diagnostic: PlatformDiagnostic | null;
}> {
  const cfg = getMetaConfig();
  const normalizedAcc = cfg.adAccountId.startsWith("act_") ? cfg.adAccountId : `act_${cfg.adAccountId}`;
  const since = fromIso.slice(0, 10);
  const until = toIso.slice(0, 10);

  const params = new URLSearchParams({
    level: "campaign",
    fields: "campaign_id,campaign_name,spend,impressions,clicks,ctr,cpm,frequency,reach,actions",
    time_range: JSON.stringify({ since, until }),
    limit: "100",
  });

  const url = `https://graph.facebook.com/${encodeURIComponent(cfg.apiVersion)}/${encodeURIComponent(normalizedAcc)}/insights?${params.toString()}`;
  console.log("[Meta Ads] Fetching campaign insights URL:", url);
  const [res, organic] = await Promise.all([
    fetch(url, {
      headers: { Authorization: `Bearer ${cfg.token}` },
      signal: AbortSignal.timeout(12_000),
    }),
    fetchMetaOrganicSummary(cfg.apiVersion, cfg.token, since, until),
  ]);
  console.log("[Meta Ads] Campaign insights response:", url, "status=", res.status, "ok=", res.ok);

  if (!res.ok) {
    throw new Error(`Meta Insights fetch failed (${res.status})`);
  }

  const body = (await res.json()) as {
    data?: Array<{
      campaign_id: string;
      campaign_name: string;
      spend?: string;
      impressions?: string;
      clicks?: string;
      ctr?: string;
      cpm?: string;
      frequency?: string;
      reach?: string;
      actions?: Array<{ action_type: string; value: string }>;
    }>;
  };

  const rows = body.data || [];
  let totalImp = 0;
  let totalClicks = 0;
  let totalReach = 0;
  let totalSpend = 0;
  let totalSaves = 0;
  let totalShares = 0;
  let totalReactions = 0;
  let totalComments = 0;
  let totalVideoViews = 0;
  let totalPostEngagement = 0;
  let freqWeighted = 0;

  const campaigns: CampaignSpend[] = rows.map((r) => {
    const spend = Number(r.spend || 0);
    const impressions = Number(r.impressions || 0);
    const clicks = Number(r.clicks || 0);
    const reach = Number(r.reach || 0);
    const frequency = Number(r.frequency || 0);
    const leads = sumActions(r.actions, ["lead", "onsite_conversion.lead_grouped"]);

    totalImp += impressions;
    totalClicks += clicks;
    totalReach += reach;
    totalSpend += spend;
    totalSaves += sumActions(r.actions, ["onsite_conversion.post_save", "onsite_conversion.post_net_save"]);
    totalShares += sumActions(r.actions, ["post"]);
    totalReactions += sumActions(r.actions, ["post_reaction", "like"]);
    totalComments += sumActions(r.actions, ["comment", "onsite_conversion.post_net_comment"]);
    totalVideoViews += sumActions(r.actions, ["video_view"]);
    totalPostEngagement += sumActions(r.actions, ["post_engagement", "page_engagement"]);
    freqWeighted += frequency * impressions;

    return {
      campaignId: r.campaign_id,
      campaignName: r.campaign_name,
      platform: "Meta",
      spend,
      gstAmount: Math.round(spend * 0.18),
      impressions,
      clicks,
      ctr: Number(r.ctr || 0),
      cpm: Number(r.cpm || 0),
      frequency,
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

  const diagnostic: PlatformDiagnostic | null = rows.length > 0 || organic.organicEnabled
    ? {
        platform: "Meta",
        impressions: totalImp,
        clicks: totalClicks,
        ctr: totalImp > 0 ? Number(((totalClicks / totalImp) * 100).toFixed(2)) : 0,
        cpm: totalImp > 0 ? Math.round((totalSpend / totalImp) * 1000) : 0,
        frequency: totalImp > 0 ? Number((freqWeighted / totalImp).toFixed(2)) : null,
        reach: totalReach + organic.organicReach,
        saves: totalSaves + organic.organicSaves,
        shares: totalShares + organic.organicShares,
        profileVisits: organic.profileVisits,
        reactions: totalReactions,
        comments: totalComments,
        videoViews: totalVideoViews,
        postEngagement: totalPostEngagement + organic.organicInteractions,
        followers: organic.followers,
        organicEnabled: organic.organicEnabled,
        isMock: false,
      }
    : null;

  return { campaigns, diagnostic };
}
