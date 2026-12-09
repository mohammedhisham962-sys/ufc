"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, Shield } from "lucide-react";
import { createCustomRoleAction } from "@/app/actions/rbac";
import { formatRoleBadgeTone } from "@/lib/rbac/permissions";
import { slugify } from "@/lib/utils";
import type { Database } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

type RoleRow = Database["public"]["Tables"]["roles"]["Row"];
type PermissionRow = Database["public"]["Tables"]["permissions"]["Row"];

export interface RoleWithPermissions extends RoleRow {
  permissions: string[];
}

interface RolesClientProps {
  roles: RoleWithPermissions[];
  allPermissions: PermissionRow[];
  canManage: boolean;
}

export function RolesClient({
  roles,
  allPermissions,
  canManage,
}: RolesClientProps) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [scope, setScope] = React.useState<"organization" | "branch">("branch");
  const [selectedPerms, setSelectedPerms] = React.useState<string[]>([
    "org:read",
    "branches:read",
  ]);
  const [pending, setPending] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const groupedPermissions = React.useMemo(() => {
    const groups = new Map<string, PermissionRow[]>();
    for (const perm of allPermissions) {
      const list = groups.get(perm.module_key) ?? [];
      list.push(perm);
      groups.set(perm.module_key, list);
    }
    return Array.from(groups.entries());
  }, [allPermissions]);

  function togglePerm(key: string) {
    setSelectedPerms((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await createCustomRoleAction({
        name,
        slug,
        description,
        scope,
        permissionKeys: selectedPerms,
      });

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: res.message ?? "Unable to create custom role.",
        });
        return;
      }

      setDialogOpen(false);
      setName("");
      setSlug("");
      setDescription("");
      setFeedback({
        type: "success",
        message: res.message ?? "Custom role created.",
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-sm text-slate-500">
          {roles.length} roles available (system templates, industry roles, and
          custom organization roles).
        </div>
        {canManage ? (
          <Button onClick={() => setDialogOpen(true)}>
            <Plus className="size-4" />
            Create Custom Role
          </Button>
        ) : null}
      </div>

      {feedback ? (
        <Alert variant={feedback.type}>{feedback.message}</Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {roles.map((role) => (
          <Card key={role.id} className="flex flex-col justify-between">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                    <Shield className="size-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base">{role.name}</CardTitle>
                    <p className="font-mono text-[11px] text-slate-400">
                      {role.slug}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  <Badge variant={formatRoleBadgeTone(role.slug)}>
                    {role.scope}
                  </Badge>
                  {role.industry_tag ? (
                    <Badge variant="lavender">{role.industry_tag}</Badge>
                  ) : null}
                  {!role.is_system ? (
                    <Badge variant="emerald">custom</Badge>
                  ) : null}
                </div>
              </div>
              {role.description ? (
                <CardDescription className="pt-1">
                  {role.description}
                </CardDescription>
              ) : null}
            </CardHeader>
            <CardContent className="pt-0">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Permissions ({role.permissions.length})
              </div>
              <div className="flex flex-wrap gap-1">
                {role.permissions.slice(0, 8).map((perm) => (
                  <Badge
                    key={perm}
                    variant="neutral"
                    className="font-mono text-[10px]"
                  >
                    {perm}
                  </Badge>
                ))}
                {role.permissions.length > 8 ? (
                  <Badge variant="violet" className="text-[10px]">
                    +{role.permissions.length - 8} more
                  </Badge>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Custom Organization Role</DialogTitle>
            <DialogDescription>
              Custom roles are strictly isolated to your organization and
              enforced by database RLS.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateRole} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="role-name">Role Name</Label>
                <Input
                  id="role-name"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setSlug(slugify(e.target.value).replace(/-/g, "_"));
                  }}
                  placeholder="Regional Trainer Lead"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role-slug">Role Slug</Label>
                <Input
                  id="role-slug"
                  required
                  value={slug}
                  onChange={(e) =>
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))
                  }
                  placeholder="regional_trainer_lead"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="role-desc">Description</Label>
                <Input
                  id="role-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Leads trainer scheduling and member onboarding"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role-scope">Access Scope</Label>
                <Select
                  value={scope}
                  onValueChange={(v) => setScope(v as "organization" | "branch")}
                >
                  <SelectTrigger id="role-scope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="branch">Branch Scoped</SelectItem>
                    <SelectItem value="organization">Organization Wide</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-3">
              <Label>Permission Matrix ({selectedPerms.length} selected)</Label>
              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 p-3 space-y-4">
                {groupedPermissions.map(([moduleKey, perms]) => (
                  <div key={moduleKey} className="space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-violet-700">
                      {moduleKey}
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {perms.map((perm) => {
                        const checked = selectedPerms.includes(perm.key);
                        return (
                          <button
                            key={perm.key}
                            type="button"
                            onClick={() => togglePerm(perm.key)}
                            className={`flex items-start gap-2 rounded-lg border p-2 text-left text-xs transition-colors cursor-pointer ${
                              checked
                                ? "border-violet-300 bg-violet-50/70 text-violet-950"
                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border ${
                                checked
                                  ? "border-violet-600 bg-violet-600 text-white"
                                  : "border-slate-300"
                              }`}
                            >
                              {checked ? <Check className="size-3" /> : null}
                            </span>
                            <div>
                              <div className="font-mono font-medium">
                                {perm.key}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {perm.description}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Custom Role"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
