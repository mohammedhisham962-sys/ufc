"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assertBranchScope,
  assertModuleEnabled,
  requireActionContext,
} from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import {
  calculateLeaveDays,
  getAvailableLeaveDays,
} from "@/lib/hr/calculations";
import {
  leaveRequestSchema,
  leaveTypeSchema,
  reviewLeaveSchema,
} from "@/lib/validations/hr";
import { writeAuditLog } from "@/lib/audit/logger";
import { getSafeErrorMessage } from "@/lib/utils";
import type { ActionResult } from "@/app/actions/auth";

export async function createLeaveTypeAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.LEAVE_APPROVE);
    assertModuleEnabled(ctx, "leave");

    const parsed = leaveTypeSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the leave type fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();

    const { data, error } = await supabase
      .from("leave_types")
      .insert({
        organization_id: ctx.activeOrganization.id,
        name: input.name,
        code: input.code,
        annual_allowance_days: input.annualAllowanceDays,
        requires_approval: input.requiresApproval,
        is_paid: input.isPaid,
        color_token: input.colorToken,
      })
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, message: error?.message ?? "Unable to create leave type." };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.userId,
      action: "leave_type.created",
      entityType: "leave_type",
      entityId: data.id,
      metadata: { name: input.name, code: input.code, allowance: input.annualAllowanceDays },
    });

    revalidatePath("/leave");
    return { ok: true, message: `Leave type "${input.name}" created.`, data: { id: data.id } };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function submitLeaveRequestAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionContext();
    assertModuleEnabled(ctx, "leave");

    const parsed = leaveRequestSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        ok: false,
        message: "Please review the leave request details.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();

    // Resolve target employee (self-service or manager filing on behalf of employee)
    let employeeQuery = supabase
      .from("employees")
      .select("id, branch_id")
      .eq("organization_id", ctx.activeOrganization.id);

    if (
      input.employeeId &&
      hasPermission(ctx.permissions, PERMISSIONS.LEAVE_APPROVE, ctx.isSuperAdmin)
    ) {
      employeeQuery = employeeQuery.eq("id", input.employeeId);
    } else {
      employeeQuery = employeeQuery.eq("user_id", ctx.userId);
    }

    const { data: employee } = await employeeQuery.maybeSingle();
    if (!employee) {
      return {
        ok: false,
        message: "No linked employee profile found for leave submission.",
      };
    }

    assertBranchScope(ctx, employee.branch_id);

    const totalDays = calculateLeaveDays(input.startDate, input.endDate);
    if (totalDays <= 0) {
      return { ok: false, message: "Invalid leave date range." };
    }

    const { data: leaveType } = await supabase
      .from("leave_types")
      .select("id, annual_allowance_days, requires_approval")
      .eq("id", input.leaveTypeId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!leaveType) {
      return { ok: false, message: "Leave type not found." };
    }

    const year = Number(input.startDate.slice(0, 4));
    const { data: balanceRow } = await supabase
      .from("leave_balances")
      .select("*")
      .eq("employee_id", employee.id)
      .eq("leave_type_id", leaveType.id)
      .eq("year", year)
      .maybeSingle();

    const currentBalance = balanceRow ?? {
      allocated_days: Number(leaveType.annual_allowance_days),
      used_days: 0,
      pending_days: 0,
    };

    const available = getAvailableLeaveDays({
      allocated_days: Number(currentBalance.allocated_days),
      used_days: Number(currentBalance.used_days),
      pending_days: Number(currentBalance.pending_days),
    });

    if (totalDays > available) {
      return {
        ok: false,
        message: `Insufficient leave balance (${available} days available, ${totalDays} requested).`,
      };
    }

    const initialStatus = leaveType.requires_approval ? "pending" : "approved";

    const { data: created, error } = await supabase
      .from("leave_requests")
      .insert({
        organization_id: ctx.activeOrganization.id,
        branch_id: employee.branch_id,
        employee_id: employee.id,
        leave_type_id: leaveType.id,
        start_date: input.startDate,
        end_date: input.endDate,
        total_days: totalDays,
        reason: input.reason,
        status: initialStatus,
      })
      .select("id")
      .single();

    if (error || !created) {
      return { ok: false, message: error?.message ?? "Unable to submit leave request." };
    }

    await supabase.from("leave_balances").upsert(
      {
        organization_id: ctx.activeOrganization.id,
        employee_id: employee.id,
        leave_type_id: leaveType.id,
        year,
        allocated_days: Number(currentBalance.allocated_days),
        used_days:
          initialStatus === "approved"
            ? Number(currentBalance.used_days) + totalDays
            : Number(currentBalance.used_days),
        pending_days:
          initialStatus === "pending"
            ? Number(currentBalance.pending_days) + totalDays
            : Number(currentBalance.pending_days),
      },
      { onConflict: "employee_id,leave_type_id,year" }
    );

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: employee.branch_id,
      actorUserId: ctx.userId,
      action: "leave.requested",
      entityType: "leave_request",
      entityId: created.id,
      metadata: {
        total_days: totalDays,
        start_date: input.startDate,
        end_date: input.endDate,
        status: initialStatus,
      },
    });

    revalidatePath("/leave");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message:
        initialStatus === "approved"
          ? "Leave request auto-approved."
          : "Leave request submitted for approval.",
      data: { id: created.id },
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function reviewLeaveRequestAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.LEAVE_APPROVE);
    assertModuleEnabled(ctx, "leave");

    const parsed = reviewLeaveSchema.safeParse(rawInput);
    if (!parsed.success) {
      return { ok: false, message: "Invalid leave review payload." };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();

    const { data: req } = await supabase
      .from("leave_requests")
      .select("*")
      .eq("id", input.requestId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!req) {
      return { ok: false, message: "Leave request not found." };
    }
    assertBranchScope(ctx, req.branch_id);

    if (req.status !== "pending") {
      return { ok: false, message: `Request is already ${req.status}.` };
    }

    const { error } = await supabase
      .from("leave_requests")
      .update({
        status: input.decision,
        reviewed_by: ctx.userId,
        reviewed_at: new Date().toISOString(),
        reviewer_notes: input.reviewerNotes || null,
      })
      .eq("id", req.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    const year = Number(req.start_date.slice(0, 4));
    const { data: balance } = await supabase
      .from("leave_balances")
      .select("*")
      .eq("employee_id", req.employee_id)
      .eq("leave_type_id", req.leave_type_id)
      .eq("year", year)
      .maybeSingle();

    if (balance) {
      const nextPending = Math.max(
        0,
        Number(balance.pending_days) - Number(req.total_days)
      );
      const nextUsed =
        input.decision === "approved"
          ? Number(balance.used_days) + Number(req.total_days)
          : Number(balance.used_days);

      await supabase
        .from("leave_balances")
        .update({
          pending_days: nextPending,
          used_days: nextUsed,
        })
        .eq("id", balance.id);
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: req.branch_id,
      actorUserId: ctx.userId,
      action:
        input.decision === "approved" ? "leave.approved" : "leave.rejected",
      entityType: "leave_request",
      entityId: req.id,
      metadata: {
        employee_id: req.employee_id,
        total_days: req.total_days,
      },
    });

    revalidatePath("/leave");
    revalidatePath("/dashboard");
    return { ok: true, message: `Leave request ${input.decision}.` };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function cancelLeaveRequestAction(
  requestId: string
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext();
    assertModuleEnabled(ctx, "leave");

    const supabase = await createSupabaseServerClient();
    const { data: req } = await supabase
      .from("leave_requests")
      .select("*, employees(user_id)")
      .eq("id", requestId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!req) {
      return { ok: false, message: "Leave request not found." };
    }

    const empUserId = (
      req.employees as unknown as { user_id: string | null } | null
    )?.user_id;
    const isSelf = empUserId === ctx.userId;
    const canApprove = hasPermission(
      ctx.permissions,
      PERMISSIONS.LEAVE_APPROVE,
      ctx.isSuperAdmin
    );

    if (!isSelf && !canApprove) {
      return { ok: false, message: "Forbidden: cannot cancel this request." };
    }

    if (req.status !== "pending") {
      return {
        ok: false,
        message: "Only pending leave requests can be cancelled.",
      };
    }

    const { error } = await supabase
      .from("leave_requests")
      .update({ status: "cancelled" })
      .eq("id", req.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    const year = Number(req.start_date.slice(0, 4));
    const { data: balance } = await supabase
      .from("leave_balances")
      .select("*")
      .eq("employee_id", req.employee_id)
      .eq("leave_type_id", req.leave_type_id)
      .eq("year", year)
      .maybeSingle();

    if (balance) {
      await supabase
        .from("leave_balances")
        .update({
          pending_days: Math.max(
            0,
            Number(balance.pending_days) - Number(req.total_days)
          ),
        })
        .eq("id", balance.id);
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: req.branch_id,
      actorUserId: ctx.userId,
      action: "leave.cancelled",
      entityType: "leave_request",
      entityId: req.id,
    });

    revalidatePath("/leave");
    return { ok: true, message: "Leave request cancelled." };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}
