import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { EmployeesClient } from "@/components/hr/employees-client";

export const metadata: Metadata = {
  title: "Employees",
};

export default async function EmployeesPage() {
  const ctx = await requireOrganizationContext();
  const canRead = hasPermission(
    ctx.permissions,
    [PERMISSIONS.EMPLOYEES_READ, PERMISSIONS.EMPLOYEES_MANAGE],
    ctx.isSuperAdmin
  );
  if (!canRead) {
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  const orgId = ctx.activeOrganization.id;

  let empQuery = supabase
    .from("employees")
    .select("*")
    .eq("organization_id", orgId)
    .order("first_name", { ascending: true });

  if (ctx.activeBranchId && ctx.activeBranchId !== "all") {
    empQuery = empQuery.eq("branch_id", ctx.activeBranchId);
  }

  const [{ data: employees }, { data: departments }, { data: documents }] =
    await Promise.all([
      empQuery,
      supabase
        .from("departments")
        .select("*")
        .eq("organization_id", orgId)
        .order("name", { ascending: true }),
      supabase
        .from("employee_documents")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false }),
    ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Employees & Departments
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Branch-scoped people directory and Supabase Storage document vault for{" "}
          {ctx.activeOrganization.name}.
        </p>
      </div>

      <EmployeesClient
        employees={employees ?? []}
        departments={departments ?? []}
        branches={ctx.accessibleBranches}
        documents={documents ?? []}
        activeBranchId={ctx.activeBranchId}
        canManage={hasPermission(
          ctx.permissions,
          PERMISSIONS.EMPLOYEES_MANAGE,
          ctx.isSuperAdmin
        )}
      />
    </div>
  );
}
