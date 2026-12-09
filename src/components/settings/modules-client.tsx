"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toggleOrganizationModuleAction } from "@/app/actions/organization";
import { MODULE_CATALOG } from "@/lib/rbac/modules";
import type { IndustryType } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Alert } from "@/components/ui/alert";

interface ModulesClientProps {
  enabledKeys: string[];
  industry: IndustryType;
  canManage: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  core: "Core Tenant & Security",
  hr_operations: "HR Operations (Phase 2)",
  finance_growth: "Payroll, Finance & Growth (Phases 3–4)",
  industry_gym: "Gym & Fitness Suite (Optional Industry Module)",
  industry_vertical: "Other Industry Modules (Optional)",
};

export function ModulesClient({
  enabledKeys,
  industry,
  canManage,
}: ModulesClientProps) {
  const router = useRouter();
  const [enabledSet, setEnabledSet] = React.useState(
    () => new Set(enabledKeys)
  );
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleToggle(moduleKey: string, nextValue: boolean) {
    setBusyKey(moduleKey);
    setFeedback(null);
    try {
      const res = await toggleOrganizationModuleAction({
        moduleKey,
        enabled: nextValue,
      });
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: res.message ?? "Unable to update module.",
        });
        return;
      }
      setEnabledSet((prev) => {
        const next = new Set(prev);
        if (nextValue) next.add(moduleKey);
        else next.delete(moduleKey);
        return next;
      });
      setFeedback({
        type: "success",
        message: res.message ?? "Module configuration updated.",
      });
      router.refresh();
    } finally {
      setBusyKey(null);
    }
  }

  const categories = Object.keys(CATEGORY_LABELS);

  return (
    <div className="space-y-6">
      {feedback ? (
        <Alert variant={feedback.type}>{feedback.message}</Alert>
      ) : null}

      {categories.map((cat) => {
        const items = MODULE_CATALOG.filter((m) => m.category === cat);
        if (items.length === 0) return null;

        return (
          <Card key={cat}>
            <CardHeader>
              <CardTitle>{CATEGORY_LABELS[cat]}</CardTitle>
              <CardDescription>
                {cat === "industry_gym"
                  ? "Gym modules are optional and only active for organizations that opt in."
                  : "Enable or disable modules per organization without affecting other tenants."}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
              {items.map((mod) => {
                const isEnabled = mod.mandatory || enabledSet.has(mod.key);
                const recommended = mod.recommendedFor?.includes(industry);

                return (
                  <div
                    key={mod.key}
                    className="flex items-start justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {mod.name}
                        </span>
                        {mod.mandatory ? (
                          <Badge variant="violet">Required</Badge>
                        ) : null}
                        {recommended ? (
                          <Badge variant="blue">Recommended</Badge>
                        ) : null}
                        {mod.phase > 1 ? (
                          <Badge variant="neutral">Phase {mod.phase}</Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {mod.description}
                      </p>
                    </div>
                    <Switch
                      aria-label={`Toggle ${mod.name}`}
                      checked={isEnabled}
                      disabled={
                        !canManage || mod.mandatory || busyKey === mod.key
                      }
                      onCheckedChange={(checked) =>
                        handleToggle(mod.key, checked)
                      }
                    />
                  </div>
                );
              })}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
