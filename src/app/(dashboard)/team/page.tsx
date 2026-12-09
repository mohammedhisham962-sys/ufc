import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import { TeamClient, type TeamMemberItem } from "@/components/rbac/team-client";

export const metadata: Metadata = {
  title: "Team & Access",
};

export default async function TeamPage() {
  const ctx = await requireOrganizationContext();
  if (
    !hasPermission(ctx.permissions, PERMISSIONS.TEAM_READ, ctx.isSuperAdmin)
  ) {
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  const orgId = ctx.activeOrganization.id;

  const [{ data: memberRows }, { data: rolesRows }, { data: branchesRows }] =
    await Promise.all([
      supabase
        .from("organization_members")
        .select(
          `
          id,
          user_id,
          role_id,
          primary_branch_id,
          all_branches,
          status,
          user_profiles (full_name, email),
          roles (name, slug),
          member_branch_access (branch_id)
        `
        )
        .eq("organization_id", orgId)
        .order("created_at", { ascending: true }),
      supabase
        .from("roles")
        .select("*")
        .or(`organization_id.is.null,organization_id.eq.${orgId}`)
        .order("name", { ascending: true }),
      supabase
        .from("branches")
        .select("*")
        .eq("organization_id", orgId)
        .order("is_headquarters", { ascending: false })
        .order("name", { ascending: true }),
    ]);

  const members: TeamMemberItem[] = (memberRows ?? []).map((row) => {
    const profile = row.user_profiles as unknown as {
      full_name: string;
      email: string;
    } | null;
    const role = row.roles as unknown as { name: string; slug: string } | null;
    const links =
      (row.member_branch_access as unknown as { branch_id: string }[] | null) ??
      [];

    return {
      id: row.id,
      userId: row.user_id,
      fullName: profile?.full_name ?? "Member",
      email: profile?.email ?? "",
      roleId: row.role_id,
      roleName: role?.name ?? "Role",
      roleSlug: role?.slug ?? "employee",
      status: row.status,
      allBranches: row.all_branches,
      primaryBranchId: row.primary_branch_id,
      branchIds: links.map((l) => l.branch_id),
    };
  });

  const assignableRoles = (rolesRows ?? []).filter(
    (r) => r.slug !== "super_admin" || ctx.isSuperAdmin
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Team & Branch Access
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Assign roles and branch-level permissions for{" "}
          {ctx.activeOrganization.name}.
        </p>
      </div>

      <TeamClient
        members={members}
        roles={assignableRoles}
        branches={branchesRows ?? []}
        canInvite={hasPermission(
          ctx.permissions,
          [PERMISSIONS.TEAM_INVITE, PERMISSIONS.TEAM_MANAGE],
          ctx.isSuperAdmin
        )}
        canManage={hasPermission(
          ctx.permissions,
          PERMISSIONS.TEAM_MANAGE,
          ctx.isSuperAdmin
        )}
      />
    </div>
  );
}
