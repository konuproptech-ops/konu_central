import { NextRequest, NextResponse } from "next/server";
import { verifyMetaWebhookSignature } from "@/lib/connectors/waba";
import { incrementWabaCounters, recordSyncRun } from "@/lib/services/auditStore";

// GET: Meta WhatsApp Cloud API Webhook verification challenge
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const mode = sp.get("hub.mode");
  const token = sp.get("hub.verify_token");
  const challenge = sp.get("hub.challenge");
  const expectedToken = process.env.WABA_WEBHOOK_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return NextResponse.json({ error: "Webhook verification failed" }, { status: 403 });
}

// POST: Receive WhatsApp Cloud API message & status events
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const sig = req.headers.get("x-hub-signature-256");

  if (!verifyMetaWebhookSignature(rawBody, sig)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      entry?: Array<{
        changes?: Array<{
          value?: {
            messages?: Array<{ from: string; type: string }>;
            statuses?: Array<{ status: string }>;
          };
        }>;
      }>;
    };

    let msgCount = 0;
    let statusCount = 0;

    for (const entry of payload.entry || []) {
      for (const change of entry.changes || []) {
        const msgs = change.value?.messages || [];
        const statuses = change.value?.statuses || [];
        msgCount += msgs.length;
        statusCount += statuses.length;
      }
    }

    if (msgCount > 0 || statusCount > 0) {
      incrementWabaCounters({
        optIns: msgCount,
        conversations: msgCount,
        replied: statusCount,
        handedToSales: Math.floor(msgCount / 2),
      });
      const now = new Date().toISOString();
      recordSyncRun({
        sourceCode: "WABA",
        startedAt: now,
        completedAt: now,
        status: "success",
        rowsPulled: msgCount + statusCount,
        message: `Processed ${msgCount} incoming messages and ${statusCount} status events`,
      });
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Malformed webhook payload" }, { status: 400 });
  }
}
