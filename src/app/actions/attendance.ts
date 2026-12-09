"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assertBranchScope,
  assertModuleEnabled,
  requireActionContext,
} from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import {
  calculateOvertimeMinutes,
  calculateShiftDurationMinutes,
  calculateWorkedMinutes,
  determineAttendanceStatus,
} from "@/lib/hr/calculations";
import { manualAttendanceSchema } from "@/lib/validations/hr";
import { writeAuditLog } from "@/lib/audit/logger";
import { getSafeErrorMessage } from "@/lib/utils";
import type { ActionResult } from "@/app/actions/auth";

export async function clockInAction(): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext();
    assertModuleEnabled(ctx, "attendance");

    const supabase = await createSupabaseServerClient();
    const { data: employee } = await supabase
      .from("employees")
      .select("id, branch_id")
      .eq("organization_id", ctx.activeOrganization.id)
      .eq("user_id", ctx.userId)
      .neq("status", "terminated")
      .maybeSingle();

    if (!employee) {
      return {
        ok: false,
        message:
          "Your user account is not linked to an active employee profile in this organization.",
      };
    }

    const now = new Date();
    const today = now.toISOString().slice(0, 10);

    const { data: existing } = await supabase
      .from("attendance_records")
      .select("id, clock_in_at")
      .eq("employee_id", employee.id)
      .eq("attendance_date", today)
      .maybeSingle();

    if (existing?.clock_in_at) {
      return { ok: false, message: "You have already clocked in today." };
    }

    // Check if employee has a scheduled shift today to detect grace/lateness
    const { data: shiftToday } = await supabase
      .from("shift_assignments")
      .select("id, start_time, shift_templates(grace_minutes)")
      .eq("employee_id", employee.id)
      .eq("shift_date", today)
      .eq("status", "scheduled")
      .maybeSingle();

    const graceMinutes =
      (
        shiftToday?.shift_templates as unknown as {
          grace_minutes: number;
        } | null
      )?.grace_minutes ?? 10;

    const status = determineAttendanceStatus(
      now,
      shiftToday?.start_time ?? null,
      graceMinutes,
      ctx.activeOrganization.timezone
    );

    const { error } = await supabase.from("attendance_records").upsert(
      {
        organization_id: ctx.activeOrganization.id,
        branch_id: employee.branch_id,
        employee_id: employee.id,
        shift_assignment_id: shiftToday?.id ?? null,
        attendance_date: today,
        clock_in_at: now.toISOString(),
        status,
        source: "web",
      },
      { onConflict: "employee_id,attendance_date" }
    );

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: employee.branch_id,
      actorUserId: ctx.userId,
      action: "attendance.clocked_in",
      entityType: "attendance_record",
      entityId: employee.id,
      metadata: { date: today, status },
    });

    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return { ok: true, message: `Clocked in (${status}).` };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function clockOutAction(breakMinutes = 0): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext();
    assertModuleEnabled(ctx, "attendance");

    const supabase = await createSupabaseServerClient();
    const { data: employee } = await supabase
      .from("employees")
      .select("id, branch_id")
      .eq("organization_id", ctx.activeOrganization.id)
      .eq("user_id", ctx.userId)
      .maybeSingle();

    if (!employee) {
      return { ok: false, message: "No linked employee profile found." };
    }

    const now = new Date();
    const today = now.toISOString().slice(0, 10);

    const { data: record } = await supabase
      .from("attendance_records")
      .select("id, clock_in_at, clock_out_at, shift_assignment_id")
      .eq("employee_id", employee.id)
      .eq("attendance_date", today)
      .maybeSingle();

    if (!record || !record.clock_in_at) {
      return { ok: false, message: "You haven't clocked in today." };
    }
    if (record.clock_out_at) {
      return { ok: false, message: "You have already clocked out today." };
    }

    let scheduledMinutes = 480;
    if (record.shift_assignment_id) {
      const { data: shift } = await supabase
        .from("shift_assignments")
        .select("start_time, end_time")
        .eq("id", record.shift_assignment_id)
        .maybeSingle();
      if (shift) {
        scheduledMinutes = calculateShiftDurationMinutes(
          shift.start_time,
          shift.end_time,
          breakMinutes
        );
      }
    }

    const workedMinutes = calculateWorkedMinutes(
      record.clock_in_at,
      now.toISOString(),
      breakMinutes
    );
    const overtimeMinutes = calculateOvertimeMinutes(
      workedMinutes,
      scheduledMinutes
    );

    const { error } = await supabase
      .from("attendance_records")
      .update({
        clock_out_at: now.toISOString(),
        break_minutes: Math.max(0, breakMinutes),
        worked_minutes: workedMinutes,
        overtime_minutes: overtimeMinutes,
      })
      .eq("id", record.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: employee.branch_id,
      actorUserId: ctx.userId,
      action: "attendance.clocked_out",
      entityType: "attendance_record",
      entityId: record.id,
      metadata: { worked_minutes: workedMinutes, overtime_minutes: overtimeMinutes },
    });

    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return { ok: true, message: "Clocked out successfully." };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function upsertManualAttendanceAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.ATTENDANCE_MANAGE);
    assertModuleEnabled(ctx, "attendance");

    const parsed = manualAttendanceSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the attendance fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    assertBranchScope(ctx, input.branchId);

    const clockInIso = `${input.attendanceDate}T${input.clockInTime}:00Z`;
    const clockOutIso = input.clockOutTime
      ? `${input.attendanceDate}T${input.clockOutTime}:00Z`
      : null;

    const workedMinutes = clockOutIso
      ? calculateWorkedMinutes(clockInIso, clockOutIso, input.breakMinutes)
      : 0;
    const overtimeMinutes = calculateOvertimeMinutes(workedMinutes, 480);

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("attendance_records").upsert(
      {
        organization_id: ctx.activeOrganization.id,
        branch_id: input.branchId,
        employee_id: input.employeeId,
        attendance_date: input.attendanceDate,
        clock_in_at: clockInIso,
        clock_out_at: clockOutIso,
        break_minutes: input.breakMinutes,
        worked_minutes: workedMinutes,
        overtime_minutes: overtimeMinutes,
        status: input.status,
        source: "manual_admin",
        notes: input.notes || null,
        approved_by: ctx.userId,
      },
      { onConflict: "employee_id,attendance_date" }
    );

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: input.branchId,
      actorUserId: ctx.userId,
      action: "attendance.manual_recorded",
      entityType: "attendance_record",
      entityId: input.employeeId,
      metadata: {
        date: input.attendanceDate,
        status: input.status,
        worked_minutes: workedMinutes,
      },
    });

    revalidatePath("/attendance");
    revalidatePath("/dashboard");
    return { ok: true, message: "Attendance record saved." };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}
