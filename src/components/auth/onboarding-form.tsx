"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2 } from "lucide-react";
import { completeOnboardingAction } from "@/app/actions/auth";
import { INDUSTRIES } from "@/lib/rbac/modules";
import { slugify } from "@/lib/utils";
import type { IndustryType } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function OnboardingForm() {
  const router = useRouter();
  const [organizationName, setOrganizationName] = React.useState("");
  const [organizationSlug, setOrganizationSlug] = React.useState("");
  const [industry, setIndustry] = React.useState<IndustryType>("gym_fitness");
  const [hqBranchName, setHqBranchName] = React.useState("Headquarters");
  const [hqBranchCode, setHqBranchCode] = React.useState("HQ");
  const [hqCity, setHqCity] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const res = await completeOnboardingAction({
        organizationName,
        organizationSlug,
        industry,
        hqBranchName,
        hqBranchCode,
        hqCity: hqCity || undefined,
        timezone: "UTC",
        currency: "USD",
      });
      if (!res.ok) {
        setError(res.message ?? "Unable to create workspace.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div className="space-y-1.5">
        <Label htmlFor="onb-name">Organization Name</Label>
        <Input
          id="onb-name"
          required
          value={organizationName}
          onChange={(e) => {
            setOrganizationName(e.target.value);
            setOrganizationSlug(slugify(e.target.value));
          }}
          placeholder="Vertex Labs"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="onb-slug">Workspace Slug</Label>
        <Input
          id="onb-slug"
          required
          value={organizationSlug}
          onChange={(e) => setOrganizationSlug(slugify(e.target.value))}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="onb-industry">Industry</Label>
        <Select
          value={industry}
          onValueChange={(val) => setIndustry(val as IndustryType)}
        >
          <SelectTrigger id="onb-industry">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {INDUSTRIES.map((i) => (
              <SelectItem key={i.id} value={i.id}>
                {i.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="onb-hq">Headquarters Name</Label>
          <Input
            id="onb-hq"
            required
            value={hqBranchName}
            onChange={(e) => setHqBranchName(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="onb-code">HQ Code</Label>
          <Input
            id="onb-code"
            required
            value={hqBranchCode}
            onChange={(e) => setHqBranchCode(e.target.value.toUpperCase())}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="onb-city">City (Optional)</Label>
        <Input
          id="onb-city"
          value={hqCity}
          onChange={(e) => setHqCity(e.target.value)}
        />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Creating Organization...
          </>
        ) : (
          <>
            <Building2 className="size-4" />
            Create Organization Workspace
          </>
        )}
      </Button>
    </form>
  );
}
