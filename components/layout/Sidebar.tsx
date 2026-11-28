"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, TrendingUp, Megaphone, Users,
  GitBranch, FileBarChart2, List, Database, Shield, Menu, X,
  LogIn, LogOut, CloudUpload, CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useFilterStore } from "@/lib/filters/filterStore";
import { useFirebaseAuth } from "@/components/firebase/FirebaseProvider";
import type { UserRole } from "@/types";

const NAV_ITEMS = [
  { href: "/overview",  label: "Overview",      icon: LayoutDashboard },
  { href: "/sales",     label: "Sales",         icon: TrendingUp      },
  { href: "/marketing", label: "Marketing",     icon: Megaphone       },
  { href: "/hr",        label: "HR",            icon: Users           },
  { href: "/funnel",    label: "Funnel",        icon: GitBranch       },
  { href: "/baseline",  label: "Ads Baseline",  icon: FileBarChart2   },
  { href: "/records",   label: "Records",       icon: List            },
];

const BOTTOM_ITEMS = [
  { href: "/data-trust", label: "Data Trust", icon: Database },
  { href: "/settings",   label: "Security",   icon: Shield   },
];

const ROLE_LABELS: Record<UserRole, { name: string; title: string; initials: string }> = {
  CEO:    { name: "Sai Chaitanya",     title: "Chief Executive",   initials: "SC" },
  SAL:    { name: "Shruthi",           title: "Head of Sales",     initials: "SH" },
  MKT:    { name: "Preeti",            title: "Digital Marketing", initials: "PR" },
  ADMIN:  { name: "Vishal / Maharshi", title: "Tech Admin",        initials: "VM" },
  VIEWER: { name: "Executive Viewer",  title: "Read-only",         initials: "EV" },
};

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  const { activeRole } = useFilterStore();
  const {
    user,
    signingIn,
    dbSyncing,
    dbCounts,
    signInWithGoogle,
    signOutUser,
    syncAllToDatabase,
  } = useFirebaseAuth();
  const userInfo = ROLE_LABELS[activeRole];

  const initials = user?.displayName
    ? user.displayName
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : userInfo.initials;

  return (
    <div className="flex flex-col h-full bg-brand text-white select-none">
      {/* Brand header */}
      <div className="px-5 h-14 flex items-center justify-between border-b border-white/[0.08]">
        <Link href="/overview" onClick={onNavigate} className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center flex-shrink-0">
            <span className="text-white font-bold text-sm leading-none tracking-tight">K</span>
          </div>
          <div className="leading-none">
            <div className="text-white font-semibold text-sm tracking-tight">KONU</div>
            <div className="text-white/45 text-[11px] mt-0.5">CEO 360°</div>
          </div>
        </Link>
        {onNavigate && (
          <button
            onClick={onNavigate}
            aria-label="Close navigation"
            className="lg:hidden text-white/60 hover:text-white p-1.5 rounded-md hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Primary navigation */}
      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(href + "/") || (href === "/overview" && path === "/");
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors duration-150",
                active
                  ? "bg-white/[0.11] text-white"
                  : "text-white/60 hover:text-white hover:bg-white/[0.05]",
              )}
            >
              <Icon className={cn("w-4 h-4 flex-shrink-0", active ? "text-white" : "text-white/45")} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Secondary navigation & always-visible account / database sync block */}
      <div className="px-3 pb-4 pt-3 space-y-1 border-t border-white/[0.08]">
        {BOTTOM_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = path === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors duration-150",
                active
                  ? "bg-white/[0.11] text-white"
                  : "text-white/55 hover:text-white hover:bg-white/[0.05]",
              )}
            >
              <Icon className={cn("w-4 h-4 flex-shrink-0", active ? "text-white" : "text-white/45")} />
              <span>{label}</span>
            </Link>
          );
        })}

        <div className="mt-3 pt-3 border-t border-white/[0.08] px-1 space-y-2.5">
          {user ? (
            <>
              <div className="flex items-center gap-2.5 px-1">
                <div className="w-7 h-7 rounded-full bg-accent/80 border border-white/20 flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-[11px] font-semibold">{initials}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-white font-medium truncate">
                    {user.displayName || userInfo.name}
                  </p>
                  <p className="text-[10px] text-white/55 truncate">
                    {user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title="Sign out"
                  className="p-1.5 rounded-md text-white/55 hover:text-white hover:bg-white/[0.08] transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="rounded-lg bg-white/[0.06] border border-white/[0.08] px-2.5 py-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Firebase DB</span>
                  </span>
                  <span className="text-white/75 tabular-nums font-medium">
                    {dbSyncing
                      ? "Saving…"
                      : dbCounts
                        ? `${dbCounts.total} saved`
                        : "Connected"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void syncAllToDatabase()}
                  disabled={dbSyncing}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/[0.11] hover:bg-white/[0.18] text-white text-[11px] font-medium transition-colors disabled:opacity-50"
                >
                  <CloudUpload className="w-3 h-3" />
                  <span>{dbSyncing ? "Syncing to DB…" : "Save All to Database"}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-accent hover:bg-sky-600 text-white text-xs font-semibold transition-colors disabled:opacity-50 shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{signingIn ? "Signing in…" : "Sign in with Google"}</span>
              </button>
              <p className="text-[10px] text-white/50 px-1 leading-snug">
                Sign in to save &amp; sync all historical and live records in Firebase DB.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <aside className="hidden lg:flex flex-col w-60 bg-brand min-h-screen flex-shrink-0 border-r border-white/[0.06]">
        <SidebarContent />
      </aside>

      <div className="lg:hidden fixed top-2.5 left-3 z-40">
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation"
          className="p-2 rounded-lg bg-brand text-white shadow-panel border border-white/10"
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 h-full shadow-float animate-slide-in">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </div>
          <div className="flex-1 bg-slate-950/40 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
        </div>
      )}
    </>
  );
}
