"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getPublicEnv,
  isSupabaseAdminConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import {
  forgotPasswordSchema,
  loginSchema,
  registerOrganizationSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";
import { buildDefaultModulesForIndustry } from "@/lib/rbac/modules";
import { ACTIVE_BRANCH_COOKIE, ACTIVE_ORG_COOKIE } from "@/lib/auth/context";
import { writeAuditLog } from "@/lib/audit/logger";
import { getSafeErrorMessage } from "@/lib/utils";
import type { IndustryType } from "@/types/database";

export interface ActionResult<T = undefined> {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  data?: T;
}

export async function loginAction(
  rawInput: unknown
): Promise<ActionResult<{ redirectTo: string }>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      message:
        "Supabase credentials are not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    };
  }

  const parsed = loginSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please check your email and password.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error || !data.user) {
      return {
        ok: false,
        message: error?.message ?? "Invalid email or password.",
      };
    }

    await writeAuditLog({
      organizationId: null,
      actorUserId: data.user.id,
      action: "auth.login",
      entityType: "user",
      entityId: data.user.id,
    });

    revalidatePath("/", "layout");
    return { ok: true, data: { redirectTo: "/dashboard" } };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function registerOrganizationAction(
  rawInput: unknown
): Promise<ActionResult<{ organizationId: string; redirectTo: string }>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      message:
        "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in .env.local.",
    };
  }

  if (!isSupabaseAdminConfigured()) {
    return {
      ok: false,
      message:
        "SUPABASE_SERVICE_ROLE_KEY is required on the server to provision isolated organizations securely.",
    };
  }

  const parsed = registerOrganizationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please correct the highlighted registration fields.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const input = parsed.data;

  try {
    const admin = createSupabaseAdminClient();

    // Ensure workspace slug is available before creating auth user
    const { data: existingOrg } = await admin
      .from("organizations")
      .select("id")
      .eq("slug", input.organizationSlug)
      .maybeSingle();

    if (existingOrg) {
      return {
        ok: false,
        message: `Workspace slug "${input.organizationSlug}" is already taken.`,
        fieldErrors: {
          organizationSlug: ["This workspace slug is already in use."],
        },
      };
    }

    const supabase = await createSupabaseServerClient();
    const env = getPublicEnv();

    const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: `${env.NEXT_PUBLIC_APP_URL}/api/auth/callback`,
        data: {
          full_name: input.fullName,
        },
      },
    });

    if (signUpError || !signUpData.user) {
      return {
        ok: false,
        message: signUpError?.message ?? "Unable to create user account.",
      };
    }

    // Ensure user_profiles row exists synchronously before RPC
    await admin.from("user_profiles").upsert(
      {
        id: signUpData.user.id,
        email: input.email,
        full_name: input.fullName,
        is_super_admin: false,
      },
      { onConflict: "id" }
    );

    const modulesPayload = buildDefaultModulesForIndustry(
      input.industry as IndustryType,
      input.enabledOptionalModules
    );

    const { data: bootstrapRows, error: bootstrapError } = await admin.rpc(
      "bootstrap_organization",
      {
        p_user_id: signUpData.user.id,
        p_org_name: input.organizationName,
        p_org_slug: input.organizationSlug,
        p_industry: input.industry,
        p_timezone: input.timezone,
        p_currency: input.currency,
        p_hq_name: input.hqBranchName,
        p_hq_code: input.hqBranchCode,
        p_hq_city: input.hqCity ?? null,
        p_hq_country: input.hqCountry,
        p_modules: modulesPayload,
      }
    );

    if (bootstrapError || !bootstrapRows || bootstrapRows.length === 0) {
      // Roll back orphaned auth user on provisioning failure
      await admin.auth.admin.deleteUser(signUpData.user.id);
      return {
        ok: false,
        message:
          bootstrapError?.message ??
          "Failed to provision organization workspace.",
      };
    }

    const provisioned = bootstrapRows[0];
    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_ORG_COOKIE, provisioned.organization_id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    cookieStore.set(ACTIVE_BRANCH_COOKIE, provisioned.branch_id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    // If email confirmations are enabled in Supabase, session may be null until verified
    const redirectTo = signUpData.session
      ? "/dashboard"
      : "/login?registered=verify-email";

    revalidatePath("/", "layout");
    return {
      ok: true,
      message: signUpData.session
        ? "Organization workspace provisioned successfully."
        : "Organization created! Please verify your email address before signing in.",
      data: {
        organizationId: provisioned.organization_id,
        redirectTo,
      },
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function forgotPasswordAction(
  rawInput: unknown
): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      message: "Supabase is not configured in .env.local.",
    };
  }

  const parsed = forgotPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Enter a valid email address.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const env = getPublicEnv();
    const { error } = await supabase.auth.resetPasswordForEmail(
      parsed.data.email,
      {
        redirectTo: `${env.NEXT_PUBLIC_APP_URL}/api/auth/callback?next=/reset-password`,
      }
    );

    if (error) {
      return { ok: false, message: error.message };
    }

    return {
      ok: true,
      message:
        "If an account exists for that email, a password reset link has been sent.",
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function resetPasswordAction(
  rawInput: unknown
): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: "Supabase is not configured." };
  }

  const parsed = resetPasswordSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      message: "Please review your new password.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
    });

    if (error) {
      return { ok: false, message: error.message };
    }

    return {
      ok: true,
      message: "Password updated successfully. Redirecting to workspace...",
    };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}

export async function signOutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_ORG_COOKIE);
  cookieStore.delete(ACTIVE_BRANCH_COOKIE);
  redirect("/login");
}

export async function completeOnboardingAction(rawInput: {
  organizationName: string;
  organizationSlug: string;
  industry: IndustryType;
  hqBranchName: string;
  hqBranchCode: string;
  hqCity?: string;
  timezone: string;
  currency: string;
}): Promise<ActionResult<{ organizationId: string }>> {
  if (!isSupabaseConfigured() || !isSupabaseAdminConfigured()) {
    return { ok: false, message: "Supabase server configuration is incomplete." };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: false, message: "Authentication required." };
    }

    const admin = createSupabaseAdminClient();
    const { data: existingOrg } = await admin
      .from("organizations")
      .select("id")
      .eq("slug", rawInput.organizationSlug)
      .maybeSingle();

    if (existingOrg) {
      return { ok: false, message: "Workspace slug is already taken." };
    }

    const modulesPayload = buildDefaultModulesForIndustry(rawInput.industry);
    const { data: rows, error } = await admin.rpc("bootstrap_organization", {
      p_user_id: user.id,
      p_org_name: rawInput.organizationName,
      p_org_slug: rawInput.organizationSlug,
      p_industry: rawInput.industry,
      p_timezone: rawInput.timezone,
      p_currency: rawInput.currency,
      p_hq_name: rawInput.hqBranchName,
      p_hq_code: rawInput.hqBranchCode,
      p_hq_city: rawInput.hqCity ?? null,
      p_hq_country: "US",
      p_modules: modulesPayload,
    });

    if (error || !rows || rows.length === 0) {
      return {
        ok: false,
        message: error?.message ?? "Failed to create organization.",
      };
    }

    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_ORG_COOKIE, rows[0].organization_id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    cookieStore.set(ACTIVE_BRANCH_COOKIE, rows[0].branch_id, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });

    revalidatePath("/", "layout");
    return { ok: true, data: { organizationId: rows[0].organization_id } };
  } catch (err) {
    return { ok: false, message: getSafeErrorMessage(err) };
  }
}
