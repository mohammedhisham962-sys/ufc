"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  assertBranchScope,
  requireActionContext,
} from "@/lib/auth/guards";
import { hasPermission, PERMISSIONS } from "@/lib/rbac/permissions";
import {
  ALLOWED_DOC_MIME_TYPES,
  departmentSchema,
  employeeSchema,
  MAX_DOC_FILE_SIZE_BYTES,
} from "@/lib/validations/hr";
import { writeAuditLog } from "@/lib/audit/logger";
import { getSafeErrorMessage } from "@/lib/utils";
import type { ActionResult } from "@/app/actions/auth";
import type { DocumentCategory } from "@/types/database";

export async function createDepartmentAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.EMPLOYEES_MANAGE);
    const parsed = departmentSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted department fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    if (input.branchId) {
      assertBranchScope(ctx, input.branchId);
    }

    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("departments")
      .insert({
        organization_id: ctx.activeOrganization.id,
        branch_id: input.branchId ?? null,
        name: input.name,
        code: input.code,
        description: input.description || null,
      })
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, message: error?.message ?? "Unable to create department." };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: input.branchId ?? null,
      actorUserId: ctx.userId,
      action: "department.created",
      entityType: "department",
      entityId: data.id,
      metadata: { name: input.name, code: input.code },
    });

    revalidatePath("/employees");
    return { ok: true, message: `Department "${input.name}" created.`, data: { id: data.id } };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function createEmployeeAction(
  rawInput: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.EMPLOYEES_MANAGE);
    const parsed = employeeSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted employee fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    assertBranchScope(ctx, input.branchId);

    const supabase = await createSupabaseServerClient();

    // Verify branch belongs to active organization
    const { data: branch } = await supabase
      .from("branches")
      .select("id")
      .eq("id", input.branchId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!branch) {
      return { ok: false, message: "Selected branch does not belong to this organization." };
    }

    // Auto-link to existing organization member if email matches
    let linkedUserId = input.userId ?? null;
    let linkedMemberId: string | null = null;
    if (!linkedUserId) {
      const { data: matchedProfile } = await supabase
        .from("user_profiles")
        .select("id")
        .ilike("email", input.email)
        .maybeSingle();
      if (matchedProfile) {
        const { data: member } = await supabase
          .from("organization_members")
          .select("id")
          .eq("organization_id", ctx.activeOrganization.id)
          .eq("user_id", matchedProfile.id)
          .maybeSingle();
        if (member) {
          linkedUserId = matchedProfile.id;
          linkedMemberId = member.id;
        }
      }
    }

    const { data, error } = await supabase
      .from("employees")
      .insert({
        organization_id: ctx.activeOrganization.id,
        branch_id: input.branchId,
        department_id: input.departmentId ?? null,
        user_id: linkedUserId,
        member_id: linkedMemberId,
        employee_code: input.employeeCode,
        first_name: input.firstName,
        last_name: input.lastName,
        email: input.email.toLowerCase(),
        phone: input.phone || null,
        job_title: input.jobTitle,
        employment_type: input.employmentType,
        status: input.status,
        hire_date: input.hireDate,
        emergency_contact:
          input.emergencyName || input.emergencyPhone
            ? {
                name: input.emergencyName ?? "",
                phone: input.emergencyPhone ?? "",
              }
            : {},
      })
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, message: error?.message ?? "Unable to create employee." };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: input.branchId,
      actorUserId: ctx.userId,
      action: "employee.created",
      entityType: "employee",
      entityId: data.id,
      metadata: {
        employee_code: input.employeeCode,
        job_title: input.jobTitle,
      },
    });

    revalidatePath("/employees");
    revalidatePath("/dashboard");
    return {
      ok: true,
      message: `${input.firstName} ${input.lastName} added to directory.`,
      data: { id: data.id },
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function updateEmployeeAction(
  employeeId: string,
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.EMPLOYEES_MANAGE);
    const parsed = employeeSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Please review the employee fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    assertBranchScope(ctx, input.branchId);

    const supabase = await createSupabaseServerClient();
    const { data: existing } = await supabase
      .from("employees")
      .select("id, branch_id")
      .eq("id", employeeId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!existing) {
      return { ok: false, message: "Employee not found in this organization." };
    }
    assertBranchScope(ctx, existing.branch_id);

    const { error } = await supabase
      .from("employees")
      .update({
        branch_id: input.branchId,
        department_id: input.departmentId ?? null,
        employee_code: input.employeeCode,
        first_name: input.firstName,
        last_name: input.lastName,
        email: input.email.toLowerCase(),
        phone: input.phone || null,
        job_title: input.jobTitle,
        employment_type: input.employmentType,
        status: input.status,
        hire_date: input.hireDate,
        emergency_contact:
          input.emergencyName || input.emergencyPhone
            ? {
                name: input.emergencyName ?? "",
                phone: input.emergencyPhone ?? "",
              }
            : {},
      })
      .eq("id", employeeId)
      .eq("organization_id", ctx.activeOrganization.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: input.branchId,
      actorUserId: ctx.userId,
      action: "employee.updated",
      entityType: "employee",
      entityId: employeeId,
      metadata: { status: input.status, job_title: input.jobTitle },
    });

    revalidatePath("/employees");
    return { ok: true, message: "Employee profile updated." };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function uploadEmployeeDocumentAction(
  formData: FormData
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.EMPLOYEES_MANAGE);

    const employeeId = String(formData.get("employeeId") ?? "");
    const title = String(formData.get("title") ?? "").trim();
    const category = String(formData.get("category") ?? "other") as DocumentCategory;
    const file = formData.get("file");

    if (!employeeId || title.length < 2) {
      return { ok: false, message: "Employee and document title are required." };
    }

    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, message: "Please select a valid document file." };
    }

    if (file.size > MAX_DOC_FILE_SIZE_BYTES) {
      return { ok: false, message: "File size exceeds 15 MB limit." };
    }

    if (
      !ALLOWED_DOC_MIME_TYPES.includes(
        file.type as (typeof ALLOWED_DOC_MIME_TYPES)[number]
      )
    ) {
      return {
        ok: false,
        message: "Only PDF, PNG, and JPEG documents are permitted.",
      };
    }

    const supabase = await createSupabaseServerClient();
    const { data: employee } = await supabase
      .from("employees")
      .select("id, branch_id")
      .eq("id", employeeId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!employee) {
      return { ok: false, message: "Employee record not found." };
    }
    assertBranchScope(ctx, employee.branch_id);

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
    const storagePath = `${ctx.activeOrganization.id}/${employee.id}/${crypto.randomUUID()}-${safeName}`;
    const buffer = new Uint8Array(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from("employee-documents")
      .upload(storagePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return { ok: false, message: uploadError.message };
    }

    const { data: docRow, error: dbError } = await supabase
      .from("employee_documents")
      .insert({
        organization_id: ctx.activeOrganization.id,
        branch_id: employee.branch_id,
        employee_id: employee.id,
        title,
        category,
        storage_path: storagePath,
        mime_type: file.type,
        file_size_bytes: file.size,
        uploaded_by: ctx.userId,
      })
      .select("id")
      .single();

    if (dbError) {
      await supabase.storage.from("employee-documents").remove([storagePath]);
      return { ok: false, message: dbError.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      branchId: employee.branch_id,
      actorUserId: ctx.userId,
      action: "employee.document_uploaded",
      entityType: "employee_document",
      entityId: docRow?.id ?? null,
      metadata: { title, category, mime_type: file.type },
    });

    revalidatePath("/employees");
    return { ok: true, message: `Document "${title}" uploaded securely.` };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function getEmployeeDocumentUrlAction(
  documentId: string
): Promise<ActionResult<{ signedUrl: string }>> {
  try {
    const ctx = await requireActionContext();
    const supabase = await createSupabaseServerClient();

    const { data: doc } = await supabase
      .from("employee_documents")
      .select("id, organization_id, branch_id, employee_id, storage_path, employees(user_id)")
      .eq("id", documentId)
      .eq("organization_id", ctx.activeOrganization.id)
      .maybeSingle();

    if (!doc) {
      return { ok: false, message: "Document not found." };
    }

    const empUserId = (doc.employees as unknown as { user_id: string | null } | null)
      ?.user_id;
    const isSelf = empUserId === ctx.userId;
    const canRead = hasPermission(
      ctx.permissions,
      PERMISSIONS.EMPLOYEES_READ,
      ctx.isSuperAdmin
    );

    if (!isSelf && !canRead) {
      return { ok: false, message: "Forbidden: cannot access this document." };
    }
    if (!isSelf) {
      assertBranchScope(ctx, doc.branch_id);
    }

    const { data, error } = await supabase.storage
      .from("employee-documents")
      .createSignedUrl(doc.storage_path, 60);

    if (error || !data?.signedUrl) {
      return { ok: false, message: error?.message ?? "Unable to generate download URL." };
    }

    return { ok: true, data: { signedUrl: data.signedUrl } };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}
