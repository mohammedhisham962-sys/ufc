import { requireOrganizationContext } from "@/lib/auth/guards";
import { AuroraShell, type ShellSummaryProps } from "@/components/layout/aurora-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireOrganizationContext();

  const shellProps: ShellSummaryProps = {
    user: {
      fullName: ctx.profile.full_name,
      email: ctx.email,
      isSuperAdmin: ctx.isSuperAdmin,
    },
    activeOrganization: {
      id: ctx.activeOrganization.id,
      name: ctx.activeOrganization.name,
      slug: ctx.activeOrganization.slug,
      industry: ctx.activeOrganization.industry,
    },
    memberships: ctx.memberships.map((m) => ({
      organizationId: m.organization.id,
      organizationName: m.organization.name,
      roleName: m.role.name,
      roleSlug: m.role.slug,
    })),
    activeRole: ctx.activeMembership
      ? {
          name: ctx.activeMembership.role.name,
          slug: ctx.activeMembership.role.slug,
        }
      : null,
    branches: ctx.accessibleBranches.map((b) => ({
      id: b.id,
      name: b.name,
      code: b.code,
      isHeadquarters: b.is_headquarters,
    })),
    activeBranchId: ctx.activeBranchId,
    canViewAllBranches:
      ctx.isSuperAdmin || Boolean(ctx.activeMembership?.allBranches),
    enabledModules: ctx.enabledModules,
    permissions: ctx.permissions,
  };

  return <AuroraShell shell={shellProps}>{children}</AuroraShell>;
}
