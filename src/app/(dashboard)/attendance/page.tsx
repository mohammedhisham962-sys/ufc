import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { AttendanceClient } from "@/components/hr/attendance-client";

export const metadata: Metadata = {
  title: "Attendance",
};

export default async function AttendancePage() {
  const ctx = await requireOrganizationContext();
  if (!ctx.enabledModules.includes("attendance")) {
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  const orgId = ctx.activeOrganization.id;
  const today = new Date().toISOString().slice(0, 10);

  let recordsQuery = supabase
    .from("attendance_records")
    .select("*")
    .eq("organization_id", orgId)
    .order("attendance_date", { ascending: false })
    .limit(100);

  let empQuery = supabase
    .from("employees")
    .select("*")
    .eq("organization_id", orgId)
    .neq("status", "terminated")
    .order("first_name", { ascending: true });

  if (ctx.activeBranchId && ctx.activeBranchId !== "all") {
    recordsQuery = recordsQuery.eq("branch_id", ctx.activeBranchId);
    empQuery = empQuery.eq("branch_id", ctx.activeBranchId);
  }

  const [{ data: records }, { data: employees }, { data: selfEmp }] =
    await Promise.all([
      recordsQuery,
      empQuery,
      supabase
        .from("employees")
        .select("*")
        .eq("organization_id", orgId)
        .eq("user_id", ctx.userId)
        .maybeSingle(),
    ]);

  const todaySelfRecord = selfEmp
    ? ((records ?? []).find(
        (r) => r.employee_id === selfEmp.id && r.attendance_date === today
      ) ?? null)
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Staff Attendance
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Self-service time clock, shift grace detection, and branch attendance
          logs.
        </p>
      </div>

      <AttendanceClient
        records={records ?? []}
        employees={employees ?? []}
        branches={ctx.accessibleBranches}
        selfEmployee={selfEmp ?? null}
        todaySelfRecord={todaySelfRecord}
        timezone={ctx.activeOrganization.timezone}
        canManage={hasPermission(
          ctx.permissions,
          PERMISSIONS.ATTENDANCE_MANAGE,
          ctx.isSuperAdmin
        )}
      />
    </div>
  );
}
