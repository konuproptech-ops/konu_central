"use client";
import { useEffect, useState } from "react";
import Panel from "@/components/shared/Panel";
import PageHeader from "@/components/shared/PageHeader";
import StatusPill from "@/components/shared/StatusPill";
import { useFilterStore } from "@/lib/filters/filterStore";
import type { AuditLogEntry, UserRole } from "@/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { ShieldCheck, Lock, LogIn, LogOut } from "lucide-react";
import { useFirebaseAuth } from "@/components/firebase/FirebaseProvider";

const ROLES: {
  role: UserRole;
  label: string;
  pii: boolean;
  export: boolean;
  drillThrough: boolean;
  pages: string;
  note: string;
}[] = [
  { role: "CEO",    label: "Chief Executive Officer (CEO · Full + Contact Info)", pii: true,  export: true,  drillThrough: true,  pages: "All screens",            note: "Sai Chaitanya" },
  { role: "SAL",    label: "Head of Sales (SAL)",                                  pii: false, export: false, drillThrough: true,  pages: "Sales, Funnel, Records", note: "Shruthi · own team" },
  { role: "MKT",    label: "Marketing Lead (MKT)",                                 pii: false, export: false, drillThrough: false, pages: "Marketing, Overview",    note: "Preeti" },
  { role: "ADMIN",  label: "System Administrator (ADMIN · No Contact Info)",       pii: false, export: true,  drillThrough: false, pages: "All screens",            note: "Vishal / Maharshi" },
  { role: "VIEWER", label: "Read-Only Viewer (VIEWER · Totals Only)",              pii: false, export: false, drillThrough: false, pages: "Overview only",          note: "Aggregate view" },
];

const SECURITY_ITEMS = [
  "Read-only permissions and server-side Secrets only — never exposed in browser code",
  "Role-Based Access Control (RBAC) with Personal Contact Info (PII) hidden automatically in /api/records and /api/export",
  "Audit log records CSV exports, contact info access, connector checks and CEO notes",
  "Spreadsheet formula-injection protection and source labels on all CSV exports",
  "Signed webhook verification supported for WhatsApp Business Cloud API (WABA)",
];

const RESTRICTED_ITEMS = [
  "Employee salary / compensation — Chief Executive Officer + Finance only",
  "Customer phone numbers and email (Personal Identifiable Information · PII) — CEO drill-down only",
  "Message body content (WhatsApp / email) — excluded from dashboard by default",
  "Legal document attachments — excluded",
  "Individual-level employee behavioural surveillance — explicitly excluded",
];

export default function SettingsPage() {
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const { activeRole, setActiveRole } = useFilterStore();
  const { user, authReady, signingIn, authError, signInWithGoogle, signOutUser } = useFirebaseAuth();

  useEffect(() => {
    const url = "/api/integrations/status";
    console.log("[Settings] Fetching URL:", url);
    fetch(url, { cache: "no-store" })
      .then((r) => {
        console.log("[Settings] Response:", url, "status=", r.status, "ok=", r.ok);
        return r.json();
      })
      .then((json) => setAuditLogs(json.auditLogs || []))
      .catch((err) => {
        console.error("[Settings] Fetch failed:", url, err);
      });
  }, []);

  return (
    <div className="max-w-screen-xl space-y-7">
      <PageHeader
        title="Access & Security"
        subtitle="Role-Based Access Control (RBAC), Personal Contact Privacy (PII) & Audit Log"
      />

      <Panel
        title="Google Account (Cloud Sync)"
        subtitle="Sign in with Google to save executive notes and SharePoint workbook configurations permanently"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          {!authReady ? (
            <p className="text-xs text-text-tertiary">Checking session…</p>
          ) : user ? (
            <>
              <div>
                <p className="text-sm font-medium text-text-primary">{user.displayName || user.email}</p>
                <p className="text-xs text-text-tertiary mt-0.5">{user.email}</p>
              </div>
              <button
                onClick={() => void signOutUser()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-surface-border bg-surface text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-subtle transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            </>
          ) : (
            <>
              <p className="text-xs text-text-secondary">
                Sign in with your Google account to persist notes and synced workbook lists.
              </p>
              <button
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand text-white text-xs font-medium hover:bg-brand-mid disabled:opacity-50 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{signingIn ? "Signing in…" : "Sign in with Google"}</span>
              </button>
            </>
          )}
        </div>
        {authError && <p className="text-xs text-rag-red mt-2">{authError}</p>}
      </Panel>

      {/* Active Role Preview Switcher (moved cleanly from sidebar) */}
      <Panel
        title="Active role preview"
        subtitle="Preview how Personal Contact Info (PII) masking and export permissions apply across roles"
      >
        <div className="flex flex-wrap gap-2">
          {ROLES.map((r) => (
            <button
              key={r.role}
              onClick={() => setActiveRole(r.role)}
              className={cn(
                "px-3.5 py-2 rounded-lg border text-xs font-medium transition-all duration-150",
                activeRole === r.role
                  ? "bg-brand border-brand text-white shadow-card"
                  : "bg-surface border-surface-border text-text-secondary hover:text-text-primary hover:bg-surface-subtle",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </Panel>

      <Panel title="Role permission matrix" noPadding>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Contact Info (PII)</th>
                <th>Export</th>
                <th>Drill-through</th>
                <th>Screens</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {ROLES.map((r) => (
                <tr key={r.role} className={activeRole === r.role ? "bg-accent-light/40" : ""}>
                  <td className="font-semibold text-text-primary">{r.role}</td>
                  <td>
                    <StatusPill variant={r.pii ? "green" : "neutral"} dot={false}>
                      {r.pii ? "Visible" : "Hidden"}
                    </StatusPill>
                  </td>
                  <td>
                    <StatusPill variant={r.export ? "green" : "neutral"} dot={false}>
                      {r.export ? "Allowed" : "Blocked"}
                    </StatusPill>
                  </td>
                  <td>
                    <StatusPill variant={r.drillThrough ? "green" : "neutral"} dot={false}>
                      {r.drillThrough ? "Yes" : "No"}
                    </StatusPill>
                  </td>
                  <td className="text-text-secondary">{r.pages}</td>
                  <td className="text-text-tertiary">{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Security audit log"
        subtitle="Recent exports, PII access, connector checks and CEO annotations"
        noPadding
      >
        {auditLogs.length === 0 ? (
          <p className="text-xs text-text-tertiary py-8 text-center">
            No audit events recorded in this session yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.slice(0, 20).map((log) => (
                  <tr key={log.id}>
                    <td className="text-xs text-text-tertiary whitespace-nowrap">
                      {formatRelativeTime(log.timestamp)}
                    </td>
                    <td className="text-xs font-medium text-text-primary whitespace-nowrap">{log.actor}</td>
                    <td>
                      <StatusPill variant="blue" dot={false}>{log.role}</StatusPill>
                    </td>
                    <td className="font-mono text-xs">{log.action}</td>
                    <td className="text-xs text-text-secondary">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Panel title="Verified security controls">
          <ul className="space-y-3">
            {SECURITY_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-text-secondary leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-rag-green mt-0.5 flex-shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Restricted data boundaries">
          <ul className="space-y-3">
            {RESTRICTED_ITEMS.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-xs sm:text-sm text-text-secondary leading-relaxed">
                <Lock className="w-4 h-4 text-rag-red mt-0.5 flex-shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
