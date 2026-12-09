import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { OrgSettingsForm } from "@/components/settings/org-settings-form";

export const metadata: Metadata = {
  title: "Organization Settings",
};

export default async function OrganizationSettingsPage() {
  const ctx = await requireOrganizationContext();
  if (!hasPermission(ctx.permissions, PERMISSIONS.ORG_READ, ctx.isSuperAdmin)) {
    redirect("/dashboard");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Organization Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage legal metadata, timezone, and default currency for{" "}
          {ctx.activeOrganization.name}.
        </p>
      </div>

      <OrgSettingsForm
        organization={ctx.activeOrganization}
        canUpdate={hasPermission(
          ctx.permissions,
          PERMISSIONS.ORG_UPDATE,
          ctx.isSuperAdmin
        )}
      />
    </div>
  );
}
