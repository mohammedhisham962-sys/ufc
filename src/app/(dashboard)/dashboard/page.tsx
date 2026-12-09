import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CalendarDays,
  Clock,
  FileClock,
  GitBranch,
  IdCard,
  Layers,
  ShieldCheck,
  Users,
} from "lucide-react";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getIndustryDefinition, MODULE_CATALOG } from "@/lib/rbac/modules";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default async function DashboardPage() {
  const ctx = await requireOrganizationContext();
  const supabase = await createSupabaseServerClient();
  const orgId = ctx.activeOrganization.id;

  const canReadTeam = hasPermission(
    ctx.permissions,
    PERMISSIONS.TEAM_READ,
    ctx.isSuperAdmin
  );
  const canReadAudit = hasPermission(
    ctx.permissions,
    PERMISSIONS.AUDIT_READ,
    ctx.isSuperAdmin
  );
  const canReadEmployees = hasPermission(
    ctx.permissions,
    [PERMISSIONS.EMPLOYEES_READ, PERMISSIONS.EMPLOYEES_MANAGE],
    ctx.isSuperAdmin
  );

  const today = new Date().toISOString().slice(0, 10);
  const branchFilter =
    ctx.activeBranchId && ctx.activeBranchId !== "all"
      ? ctx.activeBranchId
      : null;

  let empCountQuery = supabase
    .from("employees")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .neq("status", "terminated");
  let attCountQuery = supabase
    .from("attendance_records")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("attendance_date", today);
  let leaveCountQuery = supabase
    .from("leave_requests")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("status", "pending");
  let shiftCountQuery = supabase
    .from("shift_assignments")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .eq("shift_date", today);

  if (branchFilter) {
    empCountQuery = empCountQuery.eq("branch_id", branchFilter);
    attCountQuery = attCountQuery.eq("branch_id", branchFilter);
    leaveCountQuery = leaveCountQuery.eq("branch_id", branchFilter);
    shiftCountQuery = shiftCountQuery.eq("branch_id", branchFilter);
  }

  const [
    membersCountRes,
    rolesCountRes,
    auditLogsRes,
    empCountRes,
    attCountRes,
    leaveCountRes,
    shiftCountRes,
  ] = await Promise.all([
    canReadTeam
      ? supabase
          .from("organization_members")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", orgId)
          .eq("status", "active")
      : Promise.resolve({ count: null }),
    supabase
      .from("roles")
      .select("id", { count: "exact", head: true })
      .or(`organization_id.is.null,organization_id.eq.${orgId}`),
    canReadAudit
      ? supabase
          .from("audit_logs")
          .select("id, action, entity_type, created_at, metadata")
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] }),
    canReadEmployees ? empCountQuery : Promise.resolve({ count: null }),
    ctx.enabledModules.includes("attendance")
      ? attCountQuery
      : Promise.resolve({ count: null }),
    ctx.enabledModules.includes("leave")
      ? leaveCountQuery
      : Promise.resolve({ count: null }),
    ctx.enabledModules.includes("shifts")
      ? shiftCountQuery
      : Promise.resolve({ count: null }),
  ]);

  const industry = getIndustryDefinition(ctx.activeOrganization.industry);
  const enabledCatalogModules = MODULE_CATALOG.filter((m) =>
    ctx.enabledModules.includes(m.key)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {ctx.activeOrganization.name}
            </h1>
            <Badge variant="violet">{industry.label}</Badge>
            {ctx.activeBranch ? (
              <Badge variant="blue">
                Branch: {ctx.activeBranch.name} ({ctx.activeBranch.code})
              </Badge>
            ) : (
              <Badge variant="lavender">All Accessible Branches</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Tenant Foundation & Core HR · Strict RLS isolation with{" "}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
              organization_id
            </code>{" "}
            and branch scoping.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission(
            ctx.permissions,
            PERMISSIONS.BRANCHES_READ,
            ctx.isSuperAdmin
          ) ? (
            <Button variant="outline" size="sm" asChild>
              <Link href="/branches">
                Manage Branches
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          ) : null}
          {canReadTeam ? (
            <Button size="sm" asChild>
              <Link href="/team">
                Team & RBAC
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Accessible Branches</CardDescription>
              <div className="rounded-xl bg-sky-50 p-2 text-sky-700">
                <GitBranch className="size-4" />
              </div>
            </div>
            <CardTitle className="text-3xl font-bold">
              {ctx.accessibleBranches.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-slate-500">
            {ctx.accessibleBranches.filter((b) => b.status === "active").length}{" "}
            active locations
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Active Members</CardDescription>
              <div className="rounded-xl bg-violet-50 p-2 text-violet-700">
                <Users className="size-4" />
              </div>
            </div>
            <CardTitle className="text-3xl font-bold">
              {membersCountRes.count ?? "Scoped"}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-slate-500">
            {canReadTeam
              ? "Verified active memberships"
              : "Team directory restricted by role"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>RBAC Roles</CardDescription>
              <div className="rounded-xl bg-purple-50 p-2 text-purple-700">
                <ShieldCheck className="size-4" />
              </div>
            </div>
            <CardTitle className="text-3xl font-bold">
              {rolesCountRes.count ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-slate-500">
            Your role: {ctx.activeMembership?.role.name ?? "Super Admin"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Enabled Modules</CardDescription>
              <div className="rounded-xl bg-indigo-50 p-2 text-indigo-700">
                <Layers className="size-4" />
              </div>
            </div>
            <CardTitle className="text-3xl font-bold">
              {ctx.enabledModules.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-xs text-slate-500">
            Configurable per-tenant features
          </CardContent>
        </Card>
      </div>

      {/* Phase 2 Core HR Live Snapshot */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/employees" className="block group">
          <Card className="transition-colors group-hover:border-violet-300">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardDescription>Employees</CardDescription>
                <div className="rounded-xl bg-violet-50 p-2 text-violet-700">
                  <IdCard className="size-4" />
                </div>
              </div>
              <CardTitle className="text-2xl font-bold">
                {empCountRes.count ?? "—"}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-slate-500">
              Active & onboarding staff →
            </CardContent>
          </Card>
        </Link>

        {ctx.enabledModules.includes("attendance") ? (
          <Link href="/attendance" className="block group">
            <Card className="transition-colors group-hover:border-violet-300">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardDescription>Today&apos;s Attendance</CardDescription>
                  <div className="rounded-xl bg-sky-50 p-2 text-sky-700">
                    <Clock className="size-4" />
                  </div>
                </div>
                <CardTitle className="text-2xl font-bold">
                  {attCountRes.count ?? 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-slate-500">
                Clocked-in records today →
              </CardContent>
            </Card>
          </Link>
        ) : null}

        {ctx.enabledModules.includes("shifts") ? (
          <Link href="/shifts" className="block group">
            <Card className="transition-colors group-hover:border-violet-300">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardDescription>Shifts Today</CardDescription>
                  <div className="rounded-xl bg-purple-50 p-2 text-purple-700">
                    <CalendarClock className="size-4" />
                  </div>
                </div>
                <CardTitle className="text-2xl font-bold">
                  {shiftCountRes.count ?? 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-slate-500">
                Scheduled branch shifts →
              </CardContent>
            </Card>
          </Link>
        ) : null}

        {ctx.enabledModules.includes("leave") ? (
          <Link href="/leave" className="block group">
            <Card className="transition-colors group-hover:border-violet-300">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardDescription>Pending Leave</CardDescription>
                  <div className="rounded-xl bg-indigo-50 p-2 text-indigo-700">
                    <CalendarDays className="size-4" />
                  </div>
                </div>
                <CardTitle className="text-2xl font-bold">
                  {leaveCountRes.count ?? 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-slate-500">
                Awaiting manager/HR approval →
              </CardContent>
            </Card>
          </Link>
        ) : null}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Effective Permissions & Modules */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="size-4 text-violet-600" />
                  Active Modules & Access Scope
                </CardTitle>
                <CardDescription>
                  Only modules enabled for {ctx.activeOrganization.name} appear
                  in your workspace.
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/settings/modules">Configure</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Enabled Modules ({enabledCatalogModules.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {enabledCatalogModules.map((mod) => (
                  <Badge
                    key={mod.key}
                    variant={
                      mod.category === "industry_gym" ? "violet" : "neutral"
                    }
                  >
                    {mod.name}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Your Effective Permissions ({ctx.isSuperAdmin ? "All" : ctx.permissions.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ctx.isSuperAdmin ? (
                  <Badge variant="violet">Platform Super Admin (*:*)</Badge>
                ) : (
                  ctx.permissions.slice(0, 14).map((perm) => (
                    <Badge key={perm} variant="blue" className="font-mono text-[11px]">
                      {perm}
                    </Badge>
                  ))
                )}
                {!ctx.isSuperAdmin && ctx.permissions.length > 14 ? (
                  <Badge variant="neutral">
                    +{ctx.permissions.length - 14} more
                  </Badge>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Audit Trail */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileClock className="size-4 text-violet-600" />
                  Recent Security & Tenant Events
                </CardTitle>
                <CardDescription>
                  Immutable PostgreSQL audit log scoped to this organization.
                </CardDescription>
              </div>
              {canReadAudit ? (
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/audit-logs">View all</Link>
                </Button>
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            {!canReadAudit ? (
              <p className="text-sm text-slate-500 py-4">
                Your current role does not include{" "}
                <code className="font-mono text-xs">audit:read</code> permission.
              </p>
            ) : (auditLogsRes.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No organization audit events recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {auditLogsRes.data?.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 font-mono truncate">
                        {log.action}
                      </p>
                      <p className="text-xs text-slate-500 capitalize">
                        {log.entity_type}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(
                        log.created_at,
                        ctx.activeOrganization.timezone
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
