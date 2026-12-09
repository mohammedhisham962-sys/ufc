"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireActionContext } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { branchSchema } from "@/lib/validations/branch";
import { writeAuditLog } from "@/lib/audit/logger";
import { getSafeErrorMessage } from "@/lib/utils";
import type { ActionResult } from "@/app/actions/auth";

export async function createBranchAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.BRANCHES_CREATE);
    const parsed = branchSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted branch fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();

    if (input.is_headquarters) {
      await supabase
        .from("branches")
        .update({ is_headquarters: false })
        .eq("organization_id", ctx.activeOrganization.id)
        .eq("is_headquarters", true);
    }

    const { data, error } = await supabase
      .from("branches")
      .insert({
        organization_id: ctx.activeOrganization.id,
        name: input.name,
        code: input.code,
        is_headquarters: input.is_headquarters,
        email: input.email || null,
        phone: input.phone || null,
        address_line1: input.address_line1 || null,
        address_line2: input.address_line2 || null,
        city: input.city || null,
        state: input.state || null,
        postal_code: input.postal_code || null,
        country: input.country,
        timezone: input.timezone,
        status: input.status,
      })
      .select("id")
      .single();

    if (error || !data) {
      return {
        ok: false,
        message: error?.message ?? "Unable to create branch.",
      };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: data.id,
      actorUserId: ctx.userId,
      action: "branch.created",
      entityType: "branch",
      entityId: data.id,
      metadata: { name: input.name, code: input.code, is_hq: input.is_headquarters },
    });

    revalidatePath("/branches");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: `Branch "${input.name}" created.`,
      data: { id: data.id },
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function updateBranchAction(
  branchId: string,
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.BRANCHES_UPDATE);
    const parsed = branchSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted branch fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();

    const { data: existing } = await supabase
      .from("branches")
      .select("id, is_headquarters")
      .eq("id", branchId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!existing) {
      return { ok: false, message: "Branch not found in this organization." };
    }

    if (existing.is_headquarters && !input.is_headquarters) {
      return {
        ok: false,
        message:
          "Cannot remove headquarters status directly. Assign another branch as headquarters instead.",
      };
    }

    if (input.is_headquarters && !existing.is_headquarters) {
      await supabase
        .from("branches")
        .update({ is_headquarters: false })
        .eq("organization_id", ctx.activeOrganization.id)
        .eq("is_headquarters", true);
    }

    const { error } = await supabase
      .from("branches")
      .update({
        name: input.name,
        code: input.code,
        is_headquarters: input.is_headquarters,
        email: input.email || null,
        phone: input.phone || null,
        address_line1: input.address_line1 || null,
        address_line2: input.address_line2 || null,
        city: input.city || null,
        state: input.state || null,
        postal_code: input.postal_code || null,
        country: input.country,
        timezone: input.timezone,
        status: input.status,
      })
      .eq("id", branchId)
      .eq("organization_id", ctx.activeOrganization.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId,
      actorUserId: ctx.userId,
      action: "branch.updated",
      entityType: "branch",
      entityId: branchId,
      metadata: { name: input.name, code: input.code, status: input.status },
    });

    revalidatePath("/branches");
    revalidatePath("/dashboard");
    return { ok: true, message: `Branch "${input.name}" updated.` };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function toggleBranchStatusAction(
  branchId: string,
  nextStatus: "active" | "inactive"
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.BRANCHES_UPDATE);
    const supabase = await createSupabaseServerClient();

    const { data: branch } = await supabase
      .from("branches")
      .select("id, name, is_headquarters")
      .eq("id", branchId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!branch) {
      return { ok: false, message: "Branch not found." };
    }

    if (branch.is_headquarters && nextStatus === "inactive") {
      return {
        ok: false,
        message: "The headquarters branch cannot be deactivated.",
      };
    }

    const { error } = await supabase
      .from("branches")
      .update({ status: nextStatus })
      .eq("id", branchId)
      .eq("organization_id", ctx.activeOrganization.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId,
      actorUserId: ctx.userId,
      action: nextStatus === "active" ? "branch.activated" : "branch.deactivated",
      entityType: "branch",
      entityId: branchId,
      metadata: { name: branch.name, status: nextStatus },
    });

    revalidatePath("/branches");
    return {
      ok: true,
      message: `Branch "${branch.name}" marked ${nextStatus}.`,
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}
