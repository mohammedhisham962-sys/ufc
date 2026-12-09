import { redirect } from "next/navigation";
import { getTenantContext } from "@/lib/auth/context";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OnboardingForm } from "@/components/auth/onboarding-form";

export default async function OnboardingPage() {
  const ctx = await getTenantContext();
  if (!ctx) {
    redirect("/login");
  }
  if (ctx.activeOrganization) {
    redirect("/dashboard");
  }

  return (
    <div className="w-full max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Create Your First Organization</CardTitle>
          <CardDescription>
            Signed in as {ctx.email}. Set up an isolated tenant workspace to
            continue.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <OnboardingForm />
        </CardContent>
      </Card>
    </div>
  );
}
