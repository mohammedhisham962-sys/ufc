import type { Metadata } from "next";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { BranchesClient } from "@/components/branches/branches-client";

export const metadata: Metadata = {
  title: "Branches",
};

export default async function BranchesPage() {
  const ctx = await requireOrganizationContext();

  const canCreate = hasPermission(
    ctx.permissions,
    PERMISSIONS.BRANCHES_CREATE,
    ctx.isSuperAdmin
  );
  const canUpdate = hasPermission(
    ctx.permissions,
    PERMISSIONS.BRANCHES_UPDATE,
    ctx.isSuperAdmin
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Branches & Locations
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage branches for {ctx.activeOrganization.name}. Access is enforced
          by both server guards and PostgreSQL RLS.
        </p>
      </div>

      <BranchesClient
        branches={ctx.accessibleBranches}
        canCreate={canCreate}
        canUpdate={canUpdate}
        defaultTimezone={ctx.activeOrganization.timezone}
      />
    </div>
  );
}
