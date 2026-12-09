"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireActionContext } from "@/lib/auth/guards";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { MODULE_CATALOG } from "@/lib/rbac/modules";
import {
  toggleModuleSchema,
  updateOrganizationSchema,
} from "@/lib/validations/organization";
import { writeAuditLog } from "@/lib/audit/logger";
import { getSafeErrorMessage } from "@/lib/utils";
import type { ActionResult } from "@/app/actions/auth";

export async function updateOrganizationAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.ORG_UPDATE);
    const parsed = updateOrganizationSchema.safeParse(rawInput);

    if (!parsed.success) {
      return {
        ok: false,
        message: "Please fix the highlighted organization fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const input = parsed.data;
    const supabase = await createSupabaseServerClient();

    const { error } = await supabase
      .from("organizations")
      .update({
        name: input.name,
        legal_name: input.legal_name || null,
        email: input.email || null,
        phone: input.phone || null,
        website: input.website || null,
        timezone: input.timezone,
        currency: input.currency.toUpperCase(),
      })
      .eq("id", ctx.activeOrganization.id);

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.userId,
      action: "organization.updated",
      entityType: "organization",
      entityId: ctx.activeOrganization.id,
      metadata: { name: input.name, timezone: input.timezone, currency: input.currency },
    });

    revalidatePath("/", "layout");
    return { ok: true, message: "Organization profile saved." };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function toggleOrganizationModuleAction(
  rawInput: unknown
): Promise<ActionResult> {
  try {
    const ctx = await requireActionContext(PERMISSIONS.MODULES_MANAGE);
    const parsed = toggleModuleSchema.safeParse(rawInput);

    if (!parsed.success) {
      return { ok: false, message: "Invalid module configuration request." };
    }

    const { moduleKey, enabled } = parsed.data;
    const catalogItem = MODULE_CATALOG.find((m) => m.key === moduleKey);

    if (!catalogItem) {
      return { ok: false, message: "Unknown module key." };
    }

    if (catalogItem.mandatory && !enabled) {
      return {
        ok: false,
        message: `"${catalogItem.name}" is a mandatory core module and cannot be disabled.`,
      };
    }

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("organization_modules")
      .upsert(
        {
          organization_id: ctx.activeOrganization.id,
          module_key: moduleKey,
          enabled,
        },
        { onConflict: "organization_id,module_key" }
      );

    if (error) {
      return { ok: false, message: error.message };
    }

    await writeAuditLog({
      organizationId: ctx.activeOrganization.id,
      actorUserId: ctx.userId,
      action: enabled ? "module.enabled" : "module.disabled",
      entityType: "organization_module",
      entityId: moduleKey,
      metadata: { module_key: moduleKey, enabled },
    });

    revalidatePath("/", "layout");
    return {
      ok: true,
      message: `${catalogItem.name} ${enabled ? "enabled" : "disabled"}.`,
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}
