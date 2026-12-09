import { headers } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseAdminConfigured } from "@/lib/env";
import type { Json } from "@/types/database";

export interface AuditEventInput {
  organizationId: string | null;
  branchId?: string | null;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, Json | undefined>;
}

export async function writeAuditLog(event: AuditEventInput): Promise<void> {
  try {
    const reqHeaders = await headers();
    const ipAddress =
      reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      reqHeaders.get("x-real-ip") ??
      null;
    const userAgent = reqHeaders.get("user-agent") ?? null;

    const cleanMetadata: Record<string, Json> = {};
    if (event.metadata) {
      for (const [key, val] of Object.entries(event.metadata)) {
        if (val !== undefined) {
          cleanMetadata[key] = val;
        }
      }
    }

    const payload = {
      organization_id: event.organizationId,
      branch_id: event.branchId ?? null,
      actor_user_id: event.actorUserId,
      action: event.action,
      entity_type: event.entityType,
      entity_id: event.entityId ?? null,
      metadata: cleanMetadata,
      ip_address: ipAddress,
      user_agent: userAgent,
    };

    if (isSupabaseAdminConfigured()) {
      const admin = createSupabaseAdminClient();
      await admin.from("audit_logs").insert(payload);
      return;
    }

    const supabase = await createSupabaseServerClient();
    await supabase.from("audit_logs").insert(payload);
  } catch (err) {
    // Audit failures must not leak internal stack traces to end users,
    // but are logged server-side for observability.
    console.error("[audit] Failed to persist audit log:", err);
  }
}
