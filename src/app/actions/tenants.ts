"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  ACTIVE_BRANCH_COOKIE,
  ACTIVE_ORG_COOKIE,
  getTenantContext,
} from "@/lib/auth/context";
import { canAccessBranch } from "@/lib/rbac/permissions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/app/actions/auth";

export async function switchOrganizationAction(
  organizationId: string
): Promise<ActionResult> {
  const ctx = await getTenantContext();
  if (!ctx) {
    return { ok: false, message: "Authentication required." };
  }

  const isMember = ctx.memberships.some(
    (m) => m.organization.id === organizationId
  );

  if (!isMember && !ctx.isSuperAdmin) {
    return { ok: false, message: "You do not belong to that organization." };
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORG_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  cookieStore.delete(ACTIVE_BRANCH_COOKIE);

  const supabase = await createSupabaseServerClient();
  await supabase
    .from("user_profiles")
    .update({ default_organization_id: organizationId })
    .eq("id", ctx.userId);

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function switchBranchAction(
  branchIdOrAll: string
): Promise<ActionResult> {
  const ctx = await getTenantContext();
  if (!ctx || !ctx.activeOrganization) {
    return { ok: false, message: "Active organization is required." };
  }

  if (branchIdOrAll === "all") {
    const canViewAll =
      ctx.isSuperAdmin || Boolean(ctx.activeMembership?.allBranches);
    if (!canViewAll) {
      return {
        ok: false,
        message: "Your role is scoped to assigned branches only.",
      };
    }
  } else {
    const allowed =
      ctx.isSuperAdmin ||
      (ctx.activeMembership
        ? canAccessBranch(
            {
              allBranches: ctx.activeMembership.allBranches,
              primaryBranchId: ctx.activeMembership.primaryBranchId,
              assignedBranchIds: ctx.activeMembership.assignedBranchIds,
            },
            branchIdOrAll,
            ctx.isSuperAdmin
          )
        : false);

    if (!allowed) {
      return { ok: false, message: "You do not have access to that branch." };
    }
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_BRANCH_COOKIE, branchIdOrAll, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });

  revalidatePath("/", "layout");
  return { ok: true };
}
