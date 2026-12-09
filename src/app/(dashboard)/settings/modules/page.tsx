import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { ModulesClient } from "@/components/settings/modules-client";

export const metadata: Metadata = {
  title: "Module Configuration",
};

export default async function ModulesSettingsPage() {
  const ctx = await requireOrganizationContext();
  if (
    !hasPermission(
      ctx.permissions,
      [PERMISSIONS.ORG_READ, PERMISSIONS.MODULES_MANAGE],
      ctx.isSuperAdmin
    )
  ) {
    redirect("/dashboard");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Configurable Modules
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Enable only the HR and industry suites needed by{" "}
          {ctx.activeOrganization.name}. Non-gym organizations stay clean and
          focused.
        </p>
      </div>

      <ModulesClient
        enabledKeys={ctx.enabledModules}
        industry={ctx.activeOrganization.industry}
        canManage={hasPermission(
          ctx.permissions,
          PERMISSIONS.MODULES_MANAGE,
          ctx.isSuperAdmin
        )}
      />
    </div>
  );
}
