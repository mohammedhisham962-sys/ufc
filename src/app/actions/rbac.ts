"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/env";
import { requireActionContext } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import {
  customRoleSchema,
  inviteMemberSchema,
  updateMemberAccessSchema,
} from "@/lib/validations/rbac";
import { writeAuditLog } from "@/lib/audit/logger";
import { getSafeErrorMessage } from "@/lib/utils";
import type { ActionResult } from "@/app/actions/auth";

export async function createCustomRoleAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.ROLES_MANAGE);
    const parsed = customRoleSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted role fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();

    const { data: role, error: roleError } = await supabase
      .from("roles")
      .insert({
        organization_id: ctx.activeOrganization.id,
        name: input.name,
        slug: input.slug,
        description: input.description || null,
        scope: input.scope,
        is_system: false,
      })
      .select("id")
      .single();

    if (roleError || !role) {
      return {
        ok: false,
        message: roleError?.message ?? "Unable to create custom role.",
      };
    }

    const permissionRows = input.permissionKeys.map((key) => ({
      role_id: role.id,
      permission_key: key,
    }));

    const { error: permError } = await supabase
      .from("role_permissions")
      .insert(permissionRows);

    if (permError) {
      return { ok: false, message: permError.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.userId,
      action: "role.created",
      entityType: "role",
      entityId: role.id,
      metadata: {
        name: input.name,
        slug: input.slug,
        permission_count: input.permissionKeys.length,
      },
    });

    revalidatePath("/roles");
    revalidatePath("/team");
    return {
      ok: true,
      message: `Custom role "${input.name}" created.`,
      data: { id: role.id },
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function updateCustomRolePermissionsAction(
  roleId: string,
  permissionKeys: string[]
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.ROLES_MANAGE);
    if (permissionKeys.length === 0) {
      return { ok: false, message: "A role must have at least one permission." };
    }

    const supabase = await createSupabaseServerClient();
    const { data: role } = await supabase
      .from("roles")
      .select("id, name, organization_id, is_system")
      .eq("id", roleId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!role) {
      return { ok: false, message: "Custom role not found in this organization." };
    }
    if (role.is_system) {
      return { ok: false, message: "System roles cannot be modified directly." };
    }

    await supabase.from("role_permissions").delete().eq("role_id", roleId);
    const { error } = await supabase.from("role_permissions").insert(
      permissionKeys.map((key) => ({
        role_id: roleId,
        permission_key: key,
      }))
    );

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.userId,
      action: "role.permissions_updated",
      entityType: "role",
      entityId: roleId,
      metadata: { name: role.name, permission_count: permissionKeys.length },
    });

    revalidatePath("/roles");
    return { ok: true, message: `Updated permissions for "${role.name}".` };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function inviteTeamMemberAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext([
      PERMISSIONS.TEAM_INVITE,
      PERMISSIONS.TEAM_MANAGE,
    ]);

    const parsed = inviteMemberSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please review the invitation details.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    if (!isSupabaseAdminConfigured()) {
      return {
        ok: false,
        message:
          "SUPABASE_SERVICE_ROLE_KEY is required on the server to invite or link team members.",
      };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();
    const admin = createSupabaseAdminClient();

    // Verify role exists and belongs to system templates or active organization
    const { data: role } = await supabase
      .from("roles")
      .select("id, slug, organization_id")
      .eq("id", input.roleId)
      .maybeSingle();

    if (
      !role ||
      (role.organization_id !== null &&
        role.organization_id !== ctx.activeOrganization.id)
    ) {
      return { ok: false, message: "Selected role is not valid for this organization." };
    }

    if (role.slug === "super_admin" && !ctx.isSuperAdmin) {
      return {
        ok: false,
        message: "Only platform Super Admins can assign the Super Admin role.",
      };
    }

    // Verify branches belong to active organization
    const targetBranchIds = Array.from(
      new Set([
        ...(input.primaryBranchId ? [input.primaryBranchId] : []),
        ...input.branchIds,
      ])
    );

    if (!input.allBranches && targetBranchIds.length === 0) {
      return {
        ok: false,
        message: "Assign at least one branch or enable All Branches access.",
      };
    }

    if (targetBranchIds.length > 0) {
      const { data: validBranches } = await supabase
        .from("branches")
        .select("id")
        .eq("organization_id", ctx.activeOrganization.id)
        .in("id", targetBranchIds);

      if ((validBranches?.length ?? 0) !== targetBranchIds.length) {
        return {
          ok: false,
          message: "One or more selected branches do not belong to this organization.",
        };
      }
    }

    // Find existing user profile by email or invite via Supabase Admin Auth
    const normalizedEmail = input.email.toLowerCase();
    const { data: existingProfile } = await admin
      .from("user_profiles")
      .select("id")
      .ilike("email", normalizedEmail)
      .maybeSingle();

    let targetUserId = existingProfile?.id;
    let memberStatus: "active" | "invited" = "active";

    if (!targetUserId) {
      const { data: inviteData, error: inviteError } =
        await admin.auth.admin.inviteUserByEmail(normalizedEmail, {
          data: { full_name: input.fullName },
        });

      if (inviteError || !inviteData.user) {
        return {
          ok: false,
          message: inviteError?.message ?? "Failed to send user invitation.",
        };
      }

      targetUserId = inviteData.user.id;
      memberStatus = "invited";

      await admin.from("user_profiles").upsert(
        {
          id: targetUserId,
          email: normalizedEmail,
          full_name: input.fullName,
          is_super_admin: false,
          default_organization_id: ctx.activeOrganization.id,
          default_branch_id: input.primaryBranchId ?? targetBranchIds[0] ?? null,
        },
        { onConflict: "id" }
      );
    }

    const { data: memberRow, error: memberError } = await admin
      .from("organization_members")
      .upsert(
        {
          organization_id: ctx.activeOrganization.id,
          user_id: targetUserId,
          role_id: input.roleId,
          primary_branch_id: input.primaryBranchId ?? targetBranchIds[0] ?? null,
          all_branches: input.allBranches,
          status: memberStatus,
          invited_by: ctx.userId,
          joined_at: memberStatus === "active" ? new Date().toISOString() : null,
        },
        { onConflict: "organization_id,user_id" }
      )
      .select("id")
      .single();

    if (memberError || !memberRow) {
      return {
        ok: false,
        message: memberError?.message ?? "Unable to assign organization membership.",
      };
    }

    await admin
      .from("member_branch_access")
      .delete()
      .eq("member_id", memberRow.id);

    if (!input.allBranches && targetBranchIds.length > 0) {
      await admin.from("member_branch_access").insert(
        targetBranchIds.map((branchId) => ({
          member_id: memberRow.id,
          branch_id: branchId,
        }))
      );
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: input.primaryBranchId ?? null,
      actorUserId: ctx.userId,
      action: "team.member_invited",
      entityType: "organization_member",
      entityId: memberRow.id,
      metadata: {
        email: normalizedEmail,
        role_slug: role.slug,
        all_branches: input.allBranches,
      },
    });

    revalidatePath("/team");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message:
        memberStatus === "invited"
          ? `Invitation sent to ${normalizedEmail}.`
          : `${input.fullName} added to ${ctx.activeOrganization.name}.`,
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function updateTeamMemberAccessAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.TEAM_MANAGE);
    const parsed = updateMemberAccessSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Invalid team member update payload.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();

    const { data: targetMember } = await supabase
      .from("organization_members")
      .select("id, user_id, role_id, roles(slug)")
      .eq("id", input.memberId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!targetMember) {
      return { ok: false, message: "Team member not found." };
    }

    const { data: nextRole } = await supabase
      .from("roles")
      .select("id, slug, organization_id")
      .eq("id", input.roleId)
      .maybeSingle();

    if (
      !nextRole ||
      (nextRole.organization_id !== null &&
        nextRole.organization_id !== ctx.activeOrganization.id)
    ) {
      return { ok: false, message: "Invalid role selection." };
    }

    if (nextRole.slug === "super_admin" && !ctx.isSuperAdmin) {
      return {
        ok: false,
        message: "Only platform Super Admins can assign the Super Admin role.",
      };
    }

    // Prevent removing or suspending the final active org_owner
    const currentSlug = (targetMember.roles as unknown as { slug: string } | null)?.slug;
    if (
      currentSlug === "org_owner" &&
      (nextRole.slug !== "org_owner" || input.status !== "active")
    ) {
      const { count } = await supabase
        .from("organization_members")
        .select("id, roles!inner(slug)", { count: "exact", head: true })
        .eq("organization_id", ctx.activeOrganization.id)
        .eq("status", "active")
        .eq("roles.slug", "org_owner");

      if ((count ?? 0) <= 1) {
        return {
          ok: false,
          message:
            "Every organization must retain at least one active Organization Owner.",
        };
      }
    }

    const { error } = await supabase
      .from("organization_members")
      .update({
        role_id: input.roleId,
        status: input.status,
        all_branches: input.allBranches,
        primary_branch_id: input.primaryBranchId ?? input.branchIds[0] ?? null,
      })
      .eq("id", input.memberId)
      .eq("organization_id", ctx.activeOrganization.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    await supabase
      .from("member_branch_access")
      .delete()
      .eq("member_id", input.memberId);

    if (!input.allBranches && input.branchIds.length > 0) {
      await supabase.from("member_branch_access").insert(
        input.branchIds.map((branchId) => ({
          member_id: input.memberId,
          branch_id: branchId,
        }))
      );
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.userId,
      action: "team.member_updated",
      entityType: "organization_member",
      entityId: input.memberId,
      metadata: {
        role_slug: nextRole.slug,
        status: input.status,
        all_branches: input.allBranches,
      },
    });

    revalidatePath("/team");
    return { ok: true, message: "Team member access updated." };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}
