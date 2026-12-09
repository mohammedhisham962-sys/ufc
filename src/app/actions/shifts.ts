"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assertBranchScope,
  assertModuleEnabled,
  requireActionContext,
} from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { shiftAssignmentSchema, shiftTemplateSchema } from "@/lib/validations/hr";
import { writeAuditLog } from "@/lib/audit/logger";
import { getSafeErrorMessage } from "@/lib/utils";
import type { ActionResult } from "@/app/actions/auth";
import type { ShiftStatus } from "@/types/database";

export async function createShiftTemplateAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.SHIFTS_MANAGE);
    assertModuleEnabled(ctx, "shifts");

    const parsed = shiftTemplateSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the shift template fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    if (input.branchId) {
      assertBranchScope(ctx, input.branchId);
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("shift_templates")
      .insert({
        organization_id: ctx.activeOrganization.id,
        branch_id: input.branchId ?? null,
        name: input.name,
        code: input.code,
        start_time: input.startTime,
        end_time: input.endTime,
        break_minutes: input.breakMinutes,
        grace_minutes: input.graceMinutes,
        color_token: input.colorToken,
      })
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, message: error?.message ?? "Unable to create shift template." };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: input.branchId ?? null,
      actorUserId: ctx.userId,
      action: "shift_template.created",
      entityType: "shift_template",
      entityId: data.id,
      metadata: { name: input.name, code: input.code },
    });

    revalidatePath("/shifts");
    return { ok: true, message: `Shift template "${input.name}" created.`, data: { id: data.id } };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function assignShiftAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.SHIFTS_MANAGE);
    assertModuleEnabled(ctx, "shifts");

    const parsed = shiftAssignmentSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please check the shift assignment fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    assertBranchScope(ctx, input.branchId);

    const supabase = await createSupabaseServerClient();
    const { data: employee } = await supabase
      .from("employees")
      .select("id, branch_id")
      .eq("id", input.employeeId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!employee) {
      return { ok: false, message: "Employee not found in this organization." };
    }

    const { data, error } = await supabase
      .from("shift_assignments")
      .insert({
        organization_id: ctx.activeOrganization.id,
        branch_id: input.branchId,
        employee_id: input.employeeId,
        shift_template_id: input.shiftTemplateId ?? null,
        shift_date: input.shiftDate,
        start_time: input.startTime,
        end_time: input.endTime,
        notes: input.notes || null,
        created_by: ctx.userId,
      })
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, message: error?.message ?? "Unable to assign shift." };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: input.branchId,
      actorUserId: ctx.userId,
      action: "shift.assigned",
      entityType: "shift_assignment",
      entityId: data.id,
      metadata: {
        employee_id: input.employeeId,
        shift_date: input.shiftDate,
      },
    });

    revalidatePath("/shifts");
    revalidatePath("/dashboard");
    return { ok: true, message: "Shift assigned.", data: { id: data.id } };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function updateShiftStatusAction(
  assignmentId: string,
  status: ShiftStatus
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.SHIFTS_MANAGE);
    assertModuleEnabled(ctx, "shifts");

    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from("shift_assignments")
      .select("id, branch_id")
      .eq("id", assignmentId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!existing) {
      return { ok: false, message: "Shift assignment not found." };
    }
    assertBranchScope(ctx, existing.branch_id);

    const { error } = await supabase
      .from("shift_assignments")
      .update({ status })
      .eq("id", assignmentId)
      .eq("organization_id", ctx.activeOrganization.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: existing.branch_id,
      actorUserId: ctx.userId,
      action: "shift.status_updated",
      entityType: "shift_assignment",
      entityId: assignmentId,
      metadata: { status },
    });

    revalidatePath("/shifts");
    return { ok: true, message: `Shift marked ${status}.` };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}
