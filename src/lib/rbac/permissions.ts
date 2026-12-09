export const PERMISSIONS = {
  ORG_READ: "org:read",
  ORG_UPDATE: "org:update",
  MODULES_MANAGE: "modules:manage",
  BRANCHES_READ: "branches:read",
  BRANCHES_CREATE: "branches:create",
  BRANCHES_UPDATE: "branches:update",
  BRANCHES_DELETE: "branches:delete",
  ROLES_READ: "roles:read",
  ROLES_MANAGE: "roles:manage",
  TEAM_READ: "team:read",
  TEAM_INVITE: "team:invite",
  TEAM_MANAGE: "team:manage",
  AUDIT_READ: "audit:read",
  EMPLOYEES_READ: "employees:read",
  EMPLOYEES_MANAGE: "employees:manage",
  ATTENDANCE_READ: "attendance:read",
  ATTENDANCE_MANAGE: "attendance:manage",
  LEAVE_READ: "leave:read",
  LEAVE_APPROVE: "leave:approve",
  SHIFTS_MANAGE: "shifts:manage",
  PAYROLL_READ: "payroll:read",
  PAYROLL_MANAGE: "payroll:manage",
  EXPENSES_READ: "expenses:read",
  EXPENSES_APPROVE: "expenses:approve",
  ASSETS_MANAGE: "assets:manage",
  RECRUITMENT_MANAGE: "recruitment:manage",
  PERFORMANCE_MANAGE: "performance:manage",
  ANALYTICS_READ: "analytics:read",
  GYM_MEMBERS_READ: "gym_members:read",
  GYM_MEMBERS_MANAGE: "gym_members:manage",
  GYM_WORKOUTS_MANAGE: "gym_workouts:manage",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export interface BranchAccessCheckInput {
  allBranches: boolean;
  primaryBranchId: string | null;
  assignedBranchIds: string[];
}

export function hasPermission(
  grantedPermissions: Iterable<string>,
  required: PermissionKey | PermissionKey[],
  isSuperAdmin = false
): boolean {
  if (isSuperAdmin) return true;
  const set =
    grantedPermissions instanceof Set
      ? grantedPermissions
      : new Set(grantedPermissions);

  if (Array.isArray(required)) {
    return required.some((perm) => set.has(perm));
  }
  return set.has(required);
}

export function hasAllPermissions(
  grantedPermissions: Iterable<string>,
  required: PermissionKey[],
  isSuperAdmin = false
): boolean {
  if (isSuperAdmin) return true;
  const set =
    grantedPermissions instanceof Set
      ? grantedPermissions
      : new Set(grantedPermissions);
  return required.every((perm) => set.has(perm));
}

export function canAccessBranch(
  access: BranchAccessCheckInput,
  branchId: string,
  isSuperAdmin = false
): boolean {
  if (isSuperAdmin || access.allBranches) return true;
  if (access.primaryBranchId === branchId) return true;
  return access.assignedBranchIds.includes(branchId);
}

export function formatRoleBadgeTone(slug: string): "violet" | "blue" | "lavender" | "neutral" {
  switch (slug) {
    case "super_admin":
    case "org_owner":
      return "violet";
    case "hr_admin":
    case "manager":
    case "store_manager":
      return "blue";
    case "accountant":
    case "gym_trainer":
    case "clinician":
    case "faculty":
      return "lavender";
    default:
      return "neutral";
  }
}
