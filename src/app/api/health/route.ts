import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/env";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  const adminConfigured = isSupabaseAdminConfigured();

  let databaseReachable = false;
  let schemaSeeded = false;
  let dbMessage: string | null = null;

  if (supabaseConfigured) {
    try {
      const client = adminConfigured
        ? createSupabaseAdminClient()
        : await createSupabaseServerClient();

      const { data, error } = await client
        .from("permissions")
        .select("key")
        .limit(1);

      if (error) {
        dbMessage = error.message;
      } else {
        databaseReachable = true;
        schemaSeeded = (data?.length ?? 0) > 0;
      }
    } catch (err) {
      dbMessage =
        err instanceof Error ? err.message : "Failed to query Supabase.";
    }
  }

  return NextResponse.json(
    {
      status:
        supabaseConfigured && databaseReachable && schemaSeeded
          ? "healthy"
          : "setup_required",
      service: "gym-hrms",
      phase: 2,
      checks: {
        supabasePublicEnv: supabaseConfigured,
        supabaseAdminEnv: adminConfigured,
        databaseReachable,
        schemaSeeded,
      },
      message: !supabaseConfigured
        ? "Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local."
        : dbMessage,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
