"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building,
  Edit3,
  GitBranch,
  Globe,
  Loader2,
  MapPin,
  Plus,
  Power,
  Search,
} from "lucide-react";
import {
  createBranchAction,
  toggleBranchStatusAction,
  updateBranchAction,
} from "@/app/actions/branches";
import type { Database } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Switch } from "@/components/ui/switch";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type BranchRow = Database["public"]["Tables"]["branches"]["Row"];

interface BranchesClientProps {
  branches: BranchRow[];
  canCreate: boolean;
  canUpdate: boolean;
  defaultTimezone: string;
}

const emptyForm = (timezone: string) => ({
  name: "",
  code: "",
  is_headquarters: false,
  email: "",
  phone: "",
  address_line1: "",
  city: "",
  state: "",
  postal_code: "",
  country: "US",
  timezone,
  status: "active" as "active" | "inactive",
});

export function BranchesClient({
  branches,
  canCreate,
  canUpdate,
  defaultTimezone,
}: BranchesClientProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingBranch, setEditingBranch] = React.useState<BranchRow | null>(null);
  const [form, setForm] = React.useState(() => emptyForm(defaultTimezone));
  const [pending, setPending] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return branches;
    return branches.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        (b.city ?? "").toLowerCase().includes(q)
    );
  }, [branches, search]);

  function openCreate() {
    setEditingBranch(null);
    setForm(emptyForm(defaultTimezone));
    setFeedback(null);
    setDialogOpen(true);
  }

  function openEdit(branch: BranchRow) {
    setEditingBranch(branch);
    setForm({
      name: branch.name,
      code: branch.code,
      is_headquarters: branch.is_headquarters,
      email: branch.email ?? "",
      phone: branch.phone ?? "",
      address_line1: branch.address_line1 ?? "",
      city: branch.city ?? "",
      state: branch.state ?? "",
      postal_code: branch.postal_code ?? "",
      country: branch.country,
      timezone: branch.timezone,
      status: branch.status,
    });
    setFeedback(null);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = editingBranch
        ? await updateBranchAction(editingBranch.id, form)
        : await createBranchAction(form);

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: res.message ?? "Unable to save branch.",
        });
        return;
      }

      setDialogOpen(false);
      setFeedback({
        type: "success",
        message: res.message ?? "Branch saved.",
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleToggleStatus(branch: BranchRow) {
    setFeedback(null);
    const nextStatus = branch.status === "active" ? "inactive" : "active";
    const res = await toggleBranchStatusAction(branch.id, nextStatus);
    setFeedback({
      type: res.ok ? "success" : "error",
      message: res.message ?? "Status updated.",
    });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search branches by name, code, city..."
            className="pl-9"
          />
        </div>
        {canCreate ? (
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            Add Branch
          </Button>
        ) : null}
      </div>

      {feedback ? (
        <Alert variant={feedback.type}>{feedback.message}</Alert>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title={search ? "No matching branches" : "No branches configured"}
          description={
            search
              ? "Try another branch name, code, or city query."
              : "Create branches for your gyms, offices, clinics, or retail locations."
          }
          action={
            canCreate && !search ? (
              <Button onClick={openCreate}>
                <Plus className="size-4" />
                Create First Branch
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Organization Branches ({filtered.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Branch</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Timezone</TableHead>
                  <TableHead>Status</TableHead>
                  {canUpdate ? (
                    <TableHead className="text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((branch) => (
                  <TableRow key={branch.id}>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <div className="flex size-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                          <Building className="size-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 font-semibold text-slate-900">
                            <span>{branch.name}</span>
                            {branch.is_headquarters ? (
                              <Badge variant="violet">HQ</Badge>
                            ) : null}
                          </div>
                          {branch.email ? (
                            <p className="text-xs text-slate-500">
                              {branch.email}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                        {branch.code}
                      </code>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <MapPin className="size-3.5 text-slate-400" />
                        <span>
                          {[branch.city, branch.state, branch.country]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <Globe className="size-3.5 text-slate-400" />
                        <span>{branch.timezone}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          branch.status === "active" ? "emerald" : "neutral"
                        }
                      >
                        {branch.status}
                      </Badge>
                    </TableCell>
                    {canUpdate ? (
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(branch)}
                          >
                            <Edit3 className="size-3.5" />
                            Edit
                          </Button>
                          {!branch.is_headquarters ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleToggleStatus(branch)}
                            >
                              <Power className="size-3.5" />
                              {branch.status === "active"
                                ? "Deactivate"
                                : "Activate"}
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingBranch ? `Edit ${editingBranch.name}` : "Create New Branch"}
            </DialogTitle>
            <DialogDescription>
              Branches isolate local staff, schedules, and operational records
              inside your organization.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="branch-name">Branch Name</Label>
                <Input
                  id="branch-name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Downtown Studio"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="branch-code">Code</Label>
                <Input
                  id="branch-code"
                  required
                  value={form.code}
                  onChange={(e) =>
                    setForm({ ...form, code: e.target.value.toUpperCase() })
                  }
                  placeholder="DTN-01"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="branch-email">Branch Email</Label>
                <Input
                  id="branch-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="downtown@org.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="branch-phone">Phone</Label>
                <Input
                  id="branch-phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+1 555 0100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="branch-address">Address</Label>
              <Input
                id="branch-address"
                value={form.address_line1}
                onChange={(e) =>
                  setForm({ ...form, address_line1: e.target.value })
                }
                placeholder="120 Aurora Blvd"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="branch-city">City</Label>
                <Input
                  id="branch-city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="branch-country">Country</Label>
                <Input
                  id="branch-country"
                  required
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="branch-tz">Timezone</Label>
                <Input
                  id="branch-tz"
                  required
                  value={form.timezone}
                  onChange={(e) =>
                    setForm({ ...form, timezone: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Set as Headquarters
                </p>
                <p className="text-xs text-slate-500">
                  Designates this branch as the organization&apos;s primary HQ.
                </p>
              </div>
              <Switch
                checked={form.is_headquarters}
                onCheckedChange={(checked) =>
                  setForm({ ...form, is_headquarters: checked })
                }
                disabled={Boolean(editingBranch?.is_headquarters)}
              />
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
                    Saving...
                  </>
                ) : editingBranch ? (
                  "Save Changes"
                ) : (
                  "Create Branch"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
