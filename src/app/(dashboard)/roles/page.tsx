import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireOrganizationContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import {
  RolesClient,
  type RoleWithPermissions,
} from "@/components/rbac/roles-client";

export const metadata: Metadata = {
  title: "Roles & RBAC",
};

export default async function RolesPage() {
  const ctx = await requireOrganizationContext();
  if (
    !hasPermission(ctx.permissions, PERMISSIONS.ROLES_READ, ctx.isSuperAdmin)
  ) {
    redirect("/dashboard");
  }

  const supabase = await createSupabaseServerClient();
  const orgId = ctx.activeOrganization.id;

  const [{ data: roles }, { data: rolePerms }, { data: allPermissions }] =
    await Promise.all([
      supabase
        .from("roles")
        .select("*")
        .or(`organization_id.is.null,organization_id.eq.${orgId}`)
        .order("is_system", { ascending: false })
        .order("name", { ascending: true }),
      supabase.from("role_permissions").select("role_id, permission_key"),
      supabase
        .from("permissions")
        .select("*")
        .order("module_key", { ascending: true })
        .order("key", { ascending: true }),
    ]);

  const permMap = new Map<string, string[]>();
  for (const row of rolePerms ?? []) {
    const arr = permMap.get(row.role_id) ?? [];
    arr.push(row.permission_key);
    permMap.set(row.role_id, arr);
  }

  const rolesWithPermissions: RoleWithPermissions[] = (roles ?? [])
    .filter((r) => r.slug !== "super_admin" || ctx.isSuperAdmin)
    .map((r) => ({
      ...r,
      permissions: permMap.get(r.id) ?? [],
    }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Roles & Permissions (RBAC)
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Universal platform roles, industry-specific roles, and custom
          organization permission matrices.
        </p>
      </div>

      <RolesClient
        roles={rolesWithPermissions}
        allPermissions={allPermissions ?? []}
        canManage={hasPermission(
          ctx.permissions,
          PERMISSIONS.ROLES_MANAGE,
          ctx.isSuperAdmin
        )}
      />
    </div>
  );
}
