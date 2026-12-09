import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { SupabaseSetupNotice } from "@/components/shared/setup-notice";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Forgot Password",
};

export default function ForgotPasswordPage() {
  const supabaseReady = isSupabaseConfigured();

  return (
    <div className="w-full max-w-md space-y-4">
      {!supabaseReady ? <SupabaseSetupNotice /> : null}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Reset Password</CardTitle>
          <CardDescription>
            Enter your account email and we will send a secure recovery link.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ForgotPasswordForm supabaseReady={supabaseReady} />
        </CardContent>
      </Card>
    </div>
  );
}
