import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { LeaveClient } from "@/components/hr/leave-client";

export const metadata: Metadata = {
  title: "Leave Management",
};

export default async function LeavePage() {
  const ctx = await requireOrganizationContext();
  if (!ctx.enabledModules.includes("leave")) {
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  const orgId = ctx.activeOrganization.id;
  const year = new Date().getFullYear();

  let reqQuery = supabase
    .from("leave_requests")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false })
    .limit(100);

  let empQuery = supabase
    .from("employees")
    .select("*")
    .eq("organization_id", orgId)
    .neq("status", "terminated")
    .order("first_name", { ascending: true });

  if (ctx.activeBranchId && ctx.activeBranchId !== "all") {
    reqQuery = reqQuery.eq("branch_id", ctx.activeBranchId);
    empQuery = empQuery.eq("branch_id", ctx.activeBranchId);
  }

  const [
    { data: leaveTypes },
    { data: balances },
    { data: requests },
    { data: employees },
    { data: selfEmp },
  ] = await Promise.all([
    supabase
      .from("leave_types")
      .select("*")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("leave_balances")
      .select("*")
      .eq("organization_id", orgId)
      .eq("year", year),
    reqQuery,
    empQuery,
    supabase
      .from("employees")
      .select("*")
      .eq("organization_id", orgId)
      .eq("user_id", ctx.userId)
      .maybeSingle(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Leave & Time-Off
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Leave policies, accrual balances, and manager/HR approvals for{" "}
          {ctx.activeOrganization.name}.
        </p>
      </div>

      <LeaveClient
        leaveTypes={leaveTypes ?? []}
        balances={balances ?? []}
        requests={requests ?? []}
        employees={employees ?? []}
        selfEmployee={selfEmp ?? null}
        canApprove={hasPermission(
          ctx.permissions,
          PERMISSIONS.LEAVE_APPROVE,
          ctx.isSuperAdmin
        )}
      />
    </div>
  );
}
