import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "@/components/auth/login-form";
import { SupabaseSetupNotice } from "@/components/shared/setup-notice";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; error?: string; setup?: string }>;
}) {
  const params = await searchParams;
  const supabaseReady = isSupabaseConfigured();

  let notice: string | undefined;
  if (params.registered === "verify-email") {
    notice =
      "Organization provisioned! Please check your inbox and verify your email address before signing in.";
  } else if (params.error === "auth_callback_failed") {
    notice = "Authentication link expired or invalid. Please try again.";
  }

  return (
    <div className="w-full max-w-md space-y-4">
      {!supabaseReady ? <SupabaseSetupNotice /> : null}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <CardDescription>
            Sign in with your Supabase Auth credentials to access your
            organization and branches.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm supabaseReady={supabaseReady} notice={notice} />
        </CardContent>
      </Card>
    </div>
  );
}
