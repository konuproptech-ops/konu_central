import { NextRequest, NextResponse } from "next/server";
import { can, DEFAULT_SESSION } from "@/lib/auth/rbac";
import { addAnnotation, getAnnotations, recordAuditEvent, updateAnnotationStatus } from "@/lib/services/auditStore";
import type { AnnotationItem } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const metricId = req.nextUrl.searchParams.get("metricId") || undefined;
  return NextResponse.json({ annotations: getAnnotations(metricId) });
}

export async function POST(req: NextRequest) {
  const role = DEFAULT_SESSION.user.role;
  if (!can(role, "canAnnotate")) {
    return NextResponse.json({ error: "Only CEO role can create annotations" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as {
      metricId?: string;
      note?: string;
      owner?: string;
      dueDate?: string;
    };

    const metricId = (body.metricId || "").trim();
    const note = (body.note || "").trim();
    const owner = (body.owner || "").trim();
    const dueDate = (body.dueDate || "").trim();

    if (!metricId || !note || !owner || !dueDate) {
      return NextResponse.json({ error: "metricId, note, owner, and dueDate are required" }, { status: 400 });
    }

    const item = addAnnotation({
      metricId,
      note: note.slice(0, 500),
      owner: owner.slice(0, 80),
      dueDate: dueDate.slice(0, 20),
      status: "open",
      createdBy: DEFAULT_SESSION.user.name,
    });

    recordAuditEvent(DEFAULT_SESSION.user.name, role, "create_annotation", `Added annotation on ${metricId} assigned to ${owner}`);
    return NextResponse.json({ annotation: item }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const role = DEFAULT_SESSION.user.role;
  if (!can(role, "canAnnotate")) {
    return NextResponse.json({ error: "Only CEO role can update annotations" }, { status: 403 });
  }

  try {
    const body = (await req.json()) as { id?: string; status?: AnnotationItem["status"] };
    if (!body.id || !body.status || !["open", "in-progress", "resolved"].includes(body.status)) {
      return NextResponse.json({ error: "Valid id and status required" }, { status: 400 });
    }
    const updated = updateAnnotationStatus(body.id, body.status);
    if (!updated) return NextResponse.json({ error: "Annotation not found" }, { status: 404 });

    recordAuditEvent(DEFAULT_SESSION.user.name, role, "update_annotation", `Updated ${body.id} status to ${body.status}`);
    return NextResponse.json({ annotation: updated });
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
