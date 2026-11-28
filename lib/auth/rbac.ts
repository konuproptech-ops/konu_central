import type { UserRole } from "@/types";

// Permission map — backend must enforce the same rules.
// Frontend RBAC is a UX convenience, not the security boundary.

export interface Permissions {
  canViewAllScreens: boolean;
  canViewLeadPII: boolean;        // phone, email
  canViewSalaryData: boolean;
  canExport: boolean;
  canViewDrillThrough: boolean;
  canViewRestrictedCols: boolean;
  canAnnotate: boolean;
  canViewOwnerBreakdown: boolean;
}

const ROLE_PERMISSIONS: Record<UserRole, Permissions> = {
  CEO: {
    canViewAllScreens: true,
    canViewLeadPII: true,
    canViewSalaryData: true,
    canExport: true,
    canViewDrillThrough: true,
    canViewRestrictedCols: true,
    canAnnotate: true,
    canViewOwnerBreakdown: true,
  },
  SAL: {
    canViewAllScreens: false,
    canViewLeadPII: false,       // own leads only — enforced server-side
    canViewSalaryData: false,
    canExport: false,
    canViewDrillThrough: true,
    canViewRestrictedCols: false,
    canAnnotate: false,
    canViewOwnerBreakdown: true, // own team
  },
  MKT: {
    canViewAllScreens: false,
    canViewLeadPII: false,
    canViewSalaryData: false,
    canExport: false,
    canViewDrillThrough: false,
    canViewRestrictedCols: false,
    canAnnotate: false,
    canViewOwnerBreakdown: false,
  },
  ADMIN: {
    canViewAllScreens: true,
    canViewLeadPII: false,
    canViewSalaryData: false,
    canExport: true,
    canViewDrillThrough: false,
    canViewRestrictedCols: false,
    canAnnotate: false,
    canViewOwnerBreakdown: true,
  },
  VIEWER: {
    canViewAllScreens: false,
    canViewLeadPII: false,
    canViewSalaryData: false,
    canExport: false,
    canViewDrillThrough: false,
    canViewRestrictedCols: false,
    canAnnotate: false,
    canViewOwnerBreakdown: false,
  },
};

export function getPermissions(role: UserRole): Permissions {
  return ROLE_PERMISSIONS[role];
}

export function can(role: UserRole, permission: keyof Permissions): boolean {
  return ROLE_PERMISSIONS[role][permission];
}

// Default CEO operator session for server-side audit logging
export const DEFAULT_SESSION: { user: import("@/types").User } = {
  user: {
    id: "usr-001",
    name: "Sai Chaitanya",
    email: "ceo@konu.in",
    role: "CEO",
  },
};
