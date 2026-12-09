"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save } from "lucide-react";
import { updateOrganizationAction } from "@/app/actions/organization";
import type { Database } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type OrganizationRow = Database["public"]["Tables"]["organizations"]["Row"];

export function OrgSettingsForm({
  organization,
  canUpdate,
}: {
  organization: OrganizationRow;
  canUpdate: boolean;
}) {
  const router = useRouter();
  const [name, setName] = React.useState(organization.name);
  const [legalName, setLegalName] = React.useState(organization.legal_name ?? "");
  const [email, setEmail] = React.useState(organization.email ?? "");
  const [phone, setPhone] = React.useState(organization.phone ?? "");
  const [website, setWebsite] = React.useState(organization.website ?? "");
  const [timezone, setTimezone] = React.useState(organization.timezone);
  const [currency, setCurrency] = React.useState(organization.currency);
  const [pending, setPending] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await updateOrganizationAction({
        name,
        legal_name: legalName,
        email,
        phone,
        website,
        timezone,
        currency,
      });
      setFeedback({
        type: res.ok ? "success" : "error",
        message: res.message ?? "Saved.",
      });
      if (res.ok) router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization Profile</CardTitle>
        <CardDescription>
          Tenant slug <code className="font-mono text-xs">/{organization.slug}</code>{" "}
          · Industry <span className="font-medium">{organization.industry}</span>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {feedback ? (
            <Alert variant={feedback.type}>{feedback.message}</Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="org-name">Display Name</Label>
              <Input
                id="org-name"
                required
                disabled={!canUpdate || pending}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-legal">Legal Entity Name</Label>
              <Input
                id="org-legal"
                disabled={!canUpdate || pending}
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="Aura Fitness LLC"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="org-email">Official Email</Label>
              <Input
                id="org-email"
                type="email"
                disabled={!canUpdate || pending}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hr@company.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-phone">Phone</Label>
              <Input
                id="org-phone"
                disabled={!canUpdate || pending}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="org-web">Website</Label>
              <Input
                id="org-web"
                type="url"
                disabled={!canUpdate || pending}
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-tz">Default Timezone</Label>
              <Input
                id="org-tz"
                required
                disabled={!canUpdate || pending}
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="org-cur">Currency (ISO)</Label>
              <Input
                id="org-cur"
                required
                maxLength={3}
                disabled={!canUpdate || pending}
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              />
            </div>
          </div>

          {canUpdate ? (
            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="size-4" />
                  Save Profile
                </>
              )}
            </Button>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
