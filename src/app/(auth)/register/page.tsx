import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RegisterOrgForm } from "@/components/auth/register-org-form";
import { SupabaseSetupNotice } from "@/components/shared/setup-notice";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Register Organization",
};

export default function RegisterPage() {
  const supabaseReady = isSupabaseConfigured();
  const adminReady = isSupabaseAdminConfigured();

  return (
    <div className="w-full max-w-2xl space-y-4">
      {!supabaseReady ? <SupabaseSetupNotice /> : null}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Register Your Organization</CardTitle>
          <CardDescription>
            Provision an isolated multi-tenant workspace with your headquarters
            branch, Organization Owner RBAC role, and industry module presets.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterOrgForm
            supabaseReady={supabaseReady}
            adminReady={adminReady}
          />
        </CardContent>
      </Card>
    </div>
  );
}
