import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { canAccessBranch } from "@/lib/rbac/permissions";
import type { Database } from "@/types/database";

export const ACTIVE_ORG_COOKIE = "ghrms_org_id";
export const ACTIVE_BRANCH_COOKIE = "ghrms_branch_id";

type OrganizationRow = Database["public"]["Tables"]["organizations"]["Row"];
type BranchRow = Database["public"]["Tables"]["branches"]["Row"];
type UserProfileRow = Database["public"]["Tables"]["user_profiles"]["Row"];
type RoleRow = Database["public"]["Tables"]["roles"]["Row"];

export interface OrganizationMembershipSummary {
  memberId: string;
  organization: OrganizationRow;
  role: RoleRow;
  allBranches: boolean;
  primaryBranchId: string | null;
  assignedBranchIds: string[];
  permissions: string[];
}

export interface TenantContext {
  userId: string;
  email: string;
  profile: UserProfileRow;
  isSuperAdmin: boolean;
  memberships: OrganizationMembershipSummary[];
  activeOrganization: OrganizationRow | null;
  activeMembership: OrganizationMembershipSummary | null;
  accessibleBranches: BranchRow[];
  activeBranchId: string | "all" | null;
  activeBranch: BranchRow | null;
  enabledModules: string[];
  permissions: string[];
}

export async function getTenantContext(): Promise<TenantContext | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profileData } = await supabase
    .from("user_profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  const profile: UserProfileRow = profileData ?? {
    id: user.id,
    email: user.email ?? "",
    full_name:
      (user.user_metadata?.full_name as string | undefined) ??
      user.email?.split("@")[0] ??
      "User",
    avatar_path: null,
    phone: null,
    is_super_admin: false,
    default_organization_id: null,
    default_branch_id: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const isSuperAdmin = Boolean(profile.is_super_admin);

  const { data: memberRows } = await supabase
    .from("organization_members")
    .select(
      `
      id,
      organization_id,
      role_id,
      primary_branch_id,
      all_branches,
      status,
      organizations (*),
      roles (*),
      member_branch_access (branch_id)
    `
    )
    .eq("user_id", user.id)
    .eq("status", "active");

  const memberships: OrganizationMembershipSummary[] = [];

  if (memberRows && memberRows.length > 0) {
    const roleIds = Array.from(
      new Set(memberRows.map((row) => row.role_id).filter(Boolean))
    );

    const { data: rpRows } = await supabase
      .from("role_permissions")
      .select("role_id, permission_key")
      .in("role_id", roleIds);

    const permMap = new Map<string, string[]>();
    for (const rp of rpRows ?? []) {
      const list = permMap.get(rp.role_id) ?? [];
      list.push(rp.permission_key);
      permMap.set(rp.role_id, list);
    }

    for (const row of memberRows) {
      const org = row.organizations as unknown as OrganizationRow | null;
      const role = row.roles as unknown as RoleRow | null;
      const branchLinks =
        (row.member_branch_access as unknown as { branch_id: string }[] | null) ??
        [];

      if (!org || !role) continue;

      memberships.push({
        memberId: row.id,
        organization: org,
        role,
        allBranches: row.all_branches,
        primaryBranchId: row.primary_branch_id,
        assignedBranchIds: branchLinks.map((b) => b.branch_id),
        permissions: permMap.get(row.role_id) ?? [],
      });
    }
  }

  const cookieStore = await cookies();
  const cookieOrgId = cookieStore.get(ACTIVE_ORG_COOKIE)?.value;
  const cookieBranchId = cookieStore.get(ACTIVE_BRANCH_COOKIE)?.value;

  let activeMembership: OrganizationMembershipSummary | null =
    memberships.find((m) => m.organization.id === cookieOrgId) ??
    (isSuperAdmin && cookieOrgId
      ? null
      : memberships.find(
          (m) => m.organization.id === profile.default_organization_id
        ) ??
        memberships[0] ??
        null);

  let activeOrganization: OrganizationRow | null =
    activeMembership?.organization ?? null;

  // Super admin can inspect any organization selected via cookie even without direct membership
  if (!activeOrganization && isSuperAdmin) {
    const targetOrgId = cookieOrgId ?? profile.default_organization_id;
    if (targetOrgId) {
      const { data: superOrg } = await supabase
        .from("organizations")
        .select("*")
        .eq("id", targetOrgId)
        .maybeSingle();
      activeOrganization = superOrg ?? null;
    } else {
      const { data: firstOrg } = await supabase
        .from("organizations")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      activeOrganization = firstOrg ?? null;
    }
    if (activeOrganization) {
      activeMembership =
        memberships.find((m) => m.organization.id === activeOrganization?.id) ??
        null;
    }
  }

  if (!activeOrganization) {
    return {
      userId: user.id,
      email: user.email ?? profile.email,
      profile,
      isSuperAdmin,
      memberships,
      activeOrganization: null,
      activeMembership: null,
      accessibleBranches: [],
      activeBranchId: null,
      activeBranch: null,
      enabledModules: [],
      permissions: [],
    };
  }

  const [{ data: allOrgBranches }, { data: orgModules }] = await Promise.all([
    supabase
      .from("branches")
      .select("*")
      .eq("organization_id", activeOrganization.id)
      .order("is_headquarters", { ascending: false })
      .order("name", { ascending: true }),
    supabase
      .from("organization_modules")
      .select("module_key, enabled")
      .eq("organization_id", activeOrganization.id)
      .eq("enabled", true),
  ]);

  const accessibleBranches = (allOrgBranches ?? []).filter((branch) => {
    if (isSuperAdmin) return true;
    if (!activeMembership) return false;
    return canAccessBranch(
      {
        allBranches: activeMembership.allBranches,
        primaryBranchId: activeMembership.primaryBranchId,
        assignedBranchIds: activeMembership.assignedBranchIds,
      },
      branch.id,
      isSuperAdmin
    );
  });

  const canViewAllBranches = isSuperAdmin || Boolean(activeMembership?.allBranches);

  let activeBranchId: string | "all" | null = null;
  if (cookieBranchId === "all" && canViewAllBranches) {
    activeBranchId = "all";
  } else if (
    cookieBranchId &&
    accessibleBranches.some((b) => b.id === cookieBranchId)
  ) {
    activeBranchId = cookieBranchId;
  } else if (
    activeMembership?.primaryBranchId &&
    accessibleBranches.some((b) => b.id === activeMembership.primaryBranchId)
  ) {
    activeBranchId = activeMembership.primaryBranchId;
  } else if (canViewAllBranches && accessibleBranches.length > 1) {
    activeBranchId = "all";
  } else {
    activeBranchId = accessibleBranches[0]?.id ?? null;
  }

  const activeBranch =
    activeBranchId && activeBranchId !== "all"
      ? accessibleBranches.find((b) => b.id === activeBranchId) ?? null
      : null;

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile,
    isSuperAdmin,
    memberships,
    activeOrganization,
    activeMembership,
    accessibleBranches,
    activeBranchId,
    activeBranch,
    enabledModules: (orgModules ?? []).map((m) => m.module_key),
    permissions: activeMembership?.permissions ?? [],
  };
}
