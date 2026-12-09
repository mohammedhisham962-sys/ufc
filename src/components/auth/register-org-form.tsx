"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Check, Loader2, Sparkles } from "lucide-react";
import { registerOrganizationAction } from "@/app/actions/auth";
import {
  INDUSTRIES,
  MODULE_CATALOG,
  getIndustryDefinition,
} from "@/lib/rbac/modules";
import { slugify } from "@/lib/utils";
import type { IndustryType } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface RegisterOrgFormProps {
  supabaseReady: boolean;
  adminReady: boolean;
}

export function RegisterOrgForm({
  supabaseReady,
  adminReady,
}: RegisterOrgFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [organizationName, setOrganizationName] = React.useState("");
  const [organizationSlug, setOrganizationSlug] = React.useState("");
  const [slugEdited, setSlugEdited] = React.useState(false);
  const [industry, setIndustry] = React.useState<IndustryType>("gym_fitness");
  const [hqBranchName, setHqBranchName] = React.useState("Headquarters");
  const [hqBranchCode, setHqBranchCode] = React.useState("HQ");
  const [hqCity, setHqCity] = React.useState("");
  const [hqCountry, setHqCountry] = React.useState("US");
  const [timezone, setTimezone] = React.useState("UTC");
  const [currency, setCurrency] = React.useState("USD");
  const [enabledOptionalModules, setEnabledOptionalModules] = React.useState<
    string[]
  >([]);

  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>(
    {}
  );

  const selectedIndustry = getIndustryDefinition(industry);
  const presetModuleSet = React.useMemo(
    () => new Set(selectedIndustry.defaultModules),
    [selectedIndustry]
  );

  function handleOrgNameChange(value: string) {
    setOrganizationName(value);
    if (!slugEdited) {
      setOrganizationSlug(slugify(value));
    }
  }

  function toggleExtraModule(moduleKey: string) {
    setEnabledOptionalModules((prev) =>
      prev.includes(moduleKey)
        ? prev.filter((k) => k !== moduleKey)
        : [...prev, moduleKey]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setPending(true);

    try {
      const result = await registerOrganizationAction({
        fullName,
        email,
        password,
        organizationName,
        organizationSlug,
        industry,
        hqBranchName,
        hqBranchCode,
        hqCity: hqCity || undefined,
        hqCountry,
        timezone,
        currency,
        enabledOptionalModules,
      });

      if (!result.ok) {
        setError(result.message ?? "Registration failed.");
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      router.push(result.data?.redirectTo ?? "/dashboard");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  const disabled = !supabaseReady || !adminReady || pending;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error ? <Alert variant="error">{error}</Alert> : null}
      {supabaseReady && !adminReady ? (
        <Alert variant="warning">
          Server provisioning requires{" "}
          <code className="font-mono text-xs">SUPABASE_SERVICE_ROLE_KEY</code>{" "}
          in <code className="font-mono text-xs">.env.local</code>.
        </Alert>
      ) : null}

      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-700">
          <span>1. Owner Account</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="reg-fullname">Full Name</Label>
            <Input
              id="reg-fullname"
              required
              disabled={disabled}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Maya Lin"
              aria-invalid={Boolean(fieldErrors.fullName)}
            />
            {fieldErrors.fullName?.[0] ? (
              <p className="text-xs text-red-600">{fieldErrors.fullName[0]}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-email">Work Email</Label>
            <Input
              id="reg-email"
              type="email"
              required
              disabled={disabled}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="maya@aurafit.io"
              aria-invalid={Boolean(fieldErrors.email)}
            />
            {fieldErrors.email?.[0] ? (
              <p className="text-xs text-red-600">{fieldErrors.email[0]}</p>
            ) : null}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-password">Password</Label>
          <Input
            id="reg-password"
            type="password"
            required
            disabled={disabled}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min 8 chars, 1 uppercase, 1 number"
            aria-invalid={Boolean(fieldErrors.password)}
          />
          {fieldErrors.password?.[0] ? (
            <p className="text-xs text-red-600">{fieldErrors.password[0]}</p>
          ) : null}
        </div>
      </div>

      <div className="h-px bg-slate-200/80" />

      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-700">
          <span>2. Organization & Industry Profile</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="reg-org-name">Organization Name</Label>
            <Input
              id="reg-org-name"
              required
              disabled={disabled}
              value={organizationName}
              onChange={(e) => handleOrgNameChange(e.target.value)}
              placeholder="Aura Fitness Collective"
              aria-invalid={Boolean(fieldErrors.organizationName)}
            />
            {fieldErrors.organizationName?.[0] ? (
              <p className="text-xs text-red-600">
                {fieldErrors.organizationName[0]}
              </p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-org-slug">Tenant Slug</Label>
            <Input
              id="reg-org-slug"
              required
              disabled={disabled}
              value={organizationSlug}
              onChange={(e) => {
                setSlugEdited(true);
                setOrganizationSlug(slugify(e.target.value));
              }}
              placeholder="aura-fitness"
              aria-invalid={Boolean(fieldErrors.organizationSlug)}
            />
            {fieldErrors.organizationSlug?.[0] ? (
              <p className="text-xs text-red-600">
                {fieldErrors.organizationSlug[0]}
              </p>
            ) : null}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="reg-industry">Industry Vertical</Label>
          <Select
            value={industry}
            onValueChange={(val) => setIndustry(val as IndustryType)}
            disabled={disabled}
          >
            <SelectTrigger id="reg-industry">
              <SelectValue placeholder="Choose industry" />
            </SelectTrigger>
            <SelectContent>
              {INDUSTRIES.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-slate-500">{selectedIndustry.tagline}</p>
        </div>

        <div className="rounded-2xl border border-violet-200/70 bg-violet-50/40 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-violet-950">
              <Sparkles className="size-3.5 text-violet-600" />
              Auto-Configured Modules ({selectedIndustry.label})
            </span>
            <Badge variant="violet">{selectedIndustry.accentLabel}</Badge>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {MODULE_CATALOG.filter(
              (m) =>
                m.mandatory ||
                presetModuleSet.has(m.key) ||
                enabledOptionalModules.includes(m.key)
            ).map((mod) => (
              <Badge
                key={mod.key}
                variant={
                  mod.category === "industry_gym" ? "violet" : "neutral"
                }
              >
                <Check className="size-3" />
                {mod.name}
              </Badge>
            ))}
          </div>
          {industry !== "gym_fitness" ? (
            <div className="pt-1 flex items-center justify-between gap-2 border-t border-violet-200/60">
              <span className="text-xs text-slate-600">
                Gym modules are kept disabled for non-gym organizations.
              </span>
              <button
                type="button"
                onClick={() => toggleExtraModule("gym_members")}
                className="text-xs font-medium text-violet-700 hover:underline cursor-pointer"
              >
                {enabledOptionalModules.includes("gym_members")
                  ? "Remove Gym Members"
                  : "+ Opt-in Gym Members"}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="h-px bg-slate-200/80" />

      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-700">
          <span>3. Headquarters Branch</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="reg-hq-name">Branch Name</Label>
            <Input
              id="reg-hq-name"
              required
              disabled={disabled}
              value={hqBranchName}
              onChange={(e) => setHqBranchName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-hq-code">Branch Code</Label>
            <Input
              id="reg-hq-code"
              required
              disabled={disabled}
              value={hqBranchCode}
              onChange={(e) => setHqBranchCode(e.target.value.toUpperCase())}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="reg-hq-city">City (Optional)</Label>
            <Input
              id="reg-hq-city"
              disabled={disabled}
              value={hqCity}
              onChange={(e) => setHqCity(e.target.value)}
              placeholder="Austin"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-hq-country">Country</Label>
            <Input
              id="reg-hq-country"
              required
              disabled={disabled}
              value={hqCountry}
              onChange={(e) => setHqCountry(e.target.value)}
              placeholder="US"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-timezone">Timezone</Label>
            <Input
              id="reg-timezone"
              required
              disabled={disabled}
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="UTC"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg-currency">Currency</Label>
            <Input
              id="reg-currency"
              required
              maxLength={3}
              disabled={disabled}
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              placeholder="USD"
            />
          </div>
        </div>
      </div>

      <Button type="submit" className="w-full" size="lg" disabled={disabled}>
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Provisioning Isolated Workspace...
          </>
        ) : (
          <>
            <Building2 className="size-4" />
            Launch Organization Workspace
          </>
        )}
      </Button>

      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-violet-700 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
