import { redirect } from "next/navigation";
import { getTenantContext, type TenantContext } from "@/lib/auth/context";
import {
  canAccessBranch,
  hasPermission,
  type PermissionKey,
} from "@/lib/rbac/permissions";

export class AuthorizationError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 403, code = "FORBIDDEN") {
    super(message);
    this.name = "AuthorizationError";
    this.status = status;
    this.code = code;
  }
}

export async function requireAuthenticatedContext(): Promise<TenantContext> {
  const ctx = await getTenantContext();
  if (!ctx) {
    redirect("/login");
  }
  return ctx;
}

export async function requireOrganizationContext(): Promise<
  TenantContext & { activeOrganization: NonNullable<TenantContext["activeOrganization"]> }
> {
  const ctx = await requireAuthenticatedContext();
  if (!ctx.activeOrganization) {
    redirect("/onboarding");
  }
  return ctx as TenantContext & {
    activeOrganization: NonNullable<TenantContext["activeOrganization"]>;
  };
}

export async function requireActionContext(
  requiredPermission?: PermissionKey | PermissionKey[]
): Promise<
  TenantContext & { activeOrganization: NonNullable<TenantContext["activeOrganization"]> }
> {
  const ctx = await getTenantContext();
  if (!ctx) {
    throw new AuthorizationError("Authentication required.", 401, "UNAUTHORIZED");
  }
  if (!ctx.activeOrganization) {
    throw new AuthorizationError(
      "Active organization workspace is required.",
      403,
      "NO_ORGANIZATION"
    );
  }
  if (
    requiredPermission &&
    !hasPermission(ctx.permissions, requiredPermission, ctx.isSuperAdmin)
  ) {
    throw new AuthorizationError(
      "You do not have permission to perform this action.",
      403,
      "INSUFFICIENT_PERMISSIONS"
    );
  }

  return ctx as TenantContext & {
    activeOrganization: NonNullable<TenantContext["activeOrganization"]>;
  };
}

export function assertBranchScope(ctx: TenantContext, branchId: string): void {
  if (ctx.isSuperAdmin) return;
  if (!ctx.activeMembership) {
    throw new AuthorizationError("No active organization membership.", 403, "NO_MEMBERSHIP");
  }
  const allowed = canAccessBranch(
    {
      allBranches: ctx.activeMembership.allBranches,
      primaryBranchId: ctx.activeMembership.primaryBranchId,
      assignedBranchIds: ctx.activeMembership.assignedBranchIds,
    },
    branchId,
    ctx.isSuperAdmin
  );
  if (!allowed) {
    throw new AuthorizationError(
      "You do not have access to this branch.",
      403,
      "BRANCH_FORBIDDEN"
    );
  }
}

export function assertModuleEnabled(ctx: TenantContext, moduleKey: string): void {
  if (!ctx.enabledModules.includes(moduleKey)) {
    throw new AuthorizationError(
      `Module "${moduleKey}" is not enabled for this organization.`,
      403,
      "MODULE_DISABLED"
    );
  }
}
