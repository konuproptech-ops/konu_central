import type { AnnotationItem, AuditLogEntry, SyncRunLog, UserRole } from "@/types";

// Server-side in-memory stores for annotations, audit logs, sync run logs, and WABA events.
// Note: Ephemeral across container restarts unless backed by a persistent database.

const annotations: AnnotationItem[] = [
  {
    id: "ann-001",
    metricId: "M-15",
    note: "Audit hidden UTM_Campaign fields on Meta Lead Ads forms to drop unattributed leads below 10%.",
    owner: "Preeti (MKT)",
    dueDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
    status: "in-progress",
    createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    createdBy: "Sai Chaitanya",
  },
  {
    id: "ann-002",
    metricId: "S-02",
    note: "Speed to lead is 8.4m vs 5m target. Enable WABA instant auto-routing for after-hours leads.",
    owner: "Shruthi (SAL)",
    dueDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    status: "open",
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    createdBy: "Sai Chaitanya",
  },
];

const auditLogs: AuditLogEntry[] = [];
const syncRunLogs: SyncRunLog[] = [];

export interface WabaCounters {
  optIns: number;
  conversations: number;
  replied: number;
  handedToSales: number;
  lastEventAt: string | null;
}

const wabaCounters: WabaCounters = {
  optIns: 0,
  conversations: 0,
  replied: 0,
  handedToSales: 0,
  lastEventAt: null,
};

export function getAnnotations(metricId?: string): AnnotationItem[] {
  if (metricId) return annotations.filter((a) => a.metricId === metricId);
  return [...annotations].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function addAnnotation(input: Omit<AnnotationItem, "id" | "createdAt">): AnnotationItem {
  const item: AnnotationItem = {
    ...input,
    id: `ann-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
  };
  annotations.unshift(item);
  return item;
}

export function updateAnnotationStatus(id: string, status: AnnotationItem["status"]): AnnotationItem | null {
  const found = annotations.find((a) => a.id === id);
  if (!found) return null;
  found.status = status;
  return found;
}

export function recordAuditEvent(actor: string, role: UserRole, action: AuditLogEntry["action"], detail: string) {
  auditLogs.unshift({
    id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    role,
    action,
    detail,
  });
  if (auditLogs.length > 200) auditLogs.length = 200;
}

export function getAuditLogs(): AuditLogEntry[] {
  return [...auditLogs];
}

export function recordSyncRun(log: Omit<SyncRunLog, "runId">): SyncRunLog {
  const entry: SyncRunLog = {
    ...log,
    runId: `run-${log.sourceCode.toLowerCase()}-${Date.now().toString(36)}`,
  };
  syncRunLogs.unshift(entry);
  if (syncRunLogs.length > 100) syncRunLogs.length = 100;
  return entry;
}

export function getSyncRuns(): SyncRunLog[] {
  return [...syncRunLogs];
}

export function incrementWabaCounters(partial: Partial<Omit<WabaCounters, "lastEventAt">>) {
  if (partial.optIns) wabaCounters.optIns += partial.optIns;
  if (partial.conversations) wabaCounters.conversations += partial.conversations;
  if (partial.replied) wabaCounters.replied += partial.replied;
  if (partial.handedToSales) wabaCounters.handedToSales += partial.handedToSales;
  wabaCounters.lastEventAt = new Date().toISOString();
}

export function getWabaCounters(): WabaCounters {
  return { ...wabaCounters };
}
