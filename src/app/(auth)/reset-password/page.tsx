import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Set New Password",
};

export default function ResetPasswordPage() {
  return (
    <div className="w-full max-w-md">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Choose a New Password</CardTitle>
          <CardDescription>
            Set a strong password for your Gym HRMS account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResetPasswordForm supabaseReady={isSupabaseConfigured()} />
        </CardContent>
      </Card>
    </div>
  );
}
