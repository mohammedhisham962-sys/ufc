import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { ShiftsClient } from "@/components/hr/shifts-client";

export const metadata: Metadata = {
  title: "Shift Scheduling",
};

export default async function ShiftsPage() {
  const ctx = await requireOrganizationContext();
  if (!ctx.enabledModules.includes("shifts")) {
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  const orgId = ctx.activeOrganization.id;

  let assignQuery = supabase
    .from("shift_assignments")
    .select("*")
    .eq("organization_id", orgId)
    .order("shift_date", { ascending: false })
    .limit(100);

  let empQuery = supabase
    .from("employees")
    .select("*")
    .eq("organization_id", orgId)
    .neq("status", "terminated")
    .order("first_name", { ascending: true });

  if (ctx.activeBranchId && ctx.activeBranchId !== "all") {
    assignQuery = assignQuery.eq("branch_id", ctx.activeBranchId);
    empQuery = empQuery.eq("branch_id", ctx.activeBranchId);
  }

  const [{ data: templates }, { data: assignments }, { data: employees }] =
    await Promise.all([
      supabase
        .from("shift_templates")
        .select("*")
        .eq("organization_id", orgId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      assignQuery,
      empQuery,
    ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Shift Templates & Rosters
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Plan branch coverage and track scheduled shifts for{" "}
          {ctx.activeOrganization.name}.
        </p>
      </div>

      <ShiftsClient
        templates={templates ?? []}
        assignments={assignments ?? []}
        employees={employees ?? []}
        branches={ctx.accessibleBranches}
        activeBranchId={ctx.activeBranchId}
        canManage={hasPermission(
          ctx.permissions,
          PERMISSIONS.SHIFTS_MANAGE,
          ctx.isSuperAdmin
        )}
      />
    </div>
  );
}
