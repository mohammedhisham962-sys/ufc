"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Edit3, Loader2, UserPlus, Users } from "lucide-react";
import {
  inviteTeamMemberAction,
  updateTeamMemberAccessAction,
} from "@/app/actions/rbac";
import { formatRoleBadgeTone } from "@/lib/rbac/permissions";
import { formatInitials } from "@/lib/utils";
import type { Database, MemberStatus } from "@/types/database";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type BranchRow = Database["public"]["Tables"]["branches"]["Row"];
type RoleRow = Database["public"]["Tables"]["roles"]["Row"];

export interface TeamMemberItem {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  roleId: string;
  roleName: string;
  roleSlug: string;
  status: MemberStatus;
  allBranches: boolean;
  primaryBranchId: string | null;
  branchIds: string[];
}

interface TeamClientProps {
  members: TeamMemberItem[];
  roles: RoleRow[];
  branches: BranchRow[];
  canInvite: boolean;
  canManage: boolean;
}

export function TeamClient({
  members,
  roles,
  branches,
  canInvite,
  canManage,
}: TeamClientProps) {
  const router = useRouter();
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [editMember, setEditMember] = React.useState<TeamMemberItem | null>(
    null
  );

  // Invite state
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [roleId, setRoleId] = React.useState(roles[0]?.id ?? "");
  const [allBranches, setAllBranches] = React.useState(false);
  const [selectedBranches, setSelectedBranches] = React.useState<string[]>(
    branches[0]?.id ? [branches[0].id] : []
  );

  // Edit state
  const [editRoleId, setEditRoleId] = React.useState("");
  const [editStatus, setEditStatus] = React.useState<MemberStatus>("active");
  const [editAllBranches, setEditAllBranches] = React.useState(false);
  const [editBranches, setEditBranches] = React.useState<string[]>([]);

  const [pending, setPending] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  function openEdit(member: TeamMemberItem) {
    setEditMember(member);
    setEditRoleId(member.roleId);
    setEditStatus(member.status);
    setEditAllBranches(member.allBranches);
    setEditBranches(
      member.branchIds.length > 0
        ? member.branchIds
        : member.primaryBranchId
          ? [member.primaryBranchId]
          : []
    );
    setFeedback(null);
  }

  function toggleBranch(
    branchId: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) {
    setter((prev) =>
      prev.includes(branchId)
        ? prev.filter((id) => id !== branchId)
        : [...prev, branchId]
    );
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await inviteTeamMemberAction({
        fullName,
        email,
        roleId,
        allBranches,
        primaryBranchId: allBranches ? null : (selectedBranches[0] ?? null),
        branchIds: allBranches ? [] : selectedBranches,
      });

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: res.message ?? "Unable to invite member.",
        });
        return;
      }

      setInviteOpen(false);
      setFullName("");
      setEmail("");
      setFeedback({
        type: "success",
        message: res.message ?? "Member invited.",
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleUpdateAccess(e: React.FormEvent) {
    e.preventDefault();
    if (!editMember) return;
    setPending(true);
    setFeedback(null);
    try {
      const res = await updateTeamMemberAccessAction({
        memberId: editMember.id,
        roleId: editRoleId,
        status: editStatus,
        allBranches: editAllBranches,
        primaryBranchId: editAllBranches ? null : (editBranches[0] ?? null),
        branchIds: editAllBranches ? [] : editBranches,
      });

      if (!res.ok) {
        setFeedback({
          type: "error",
          message: res.message ?? "Unable to update member access.",
        });
        return;
      }

      setEditMember(null);
      setFeedback({
        type: "success",
        message: res.message ?? "Member access updated.",
      });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  const branchNameMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const b of branches) map.set(b.id, `${b.name} (${b.code})`);
    return map;
  }, [branches]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {members.length} team member{members.length === 1 ? "" : "s"} in this
          organization.
        </p>
        {canInvite ? (
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus className="size-4" />
            Invite Member
          </Button>
        ) : null}
      </div>

      {feedback ? (
        <Alert variant={feedback.type}>{feedback.message}</Alert>
      ) : null}

      {members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No team members yet"
          description="Invite HR admins, branch managers, accountants, trainers, or staff members."
        />
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Organization Access Roster</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Branch Access</TableHead>
                  <TableHead>Status</TableHead>
                  {canManage ? (
                    <TableHead className="text-right">Actions</TableHead>
                  ) : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">
                          {formatInitials(member.fullName)}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {member.fullName}
                          </p>
                          <p className="text-xs text-slate-500">{member.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={formatRoleBadgeTone(member.roleSlug)}>
                        {member.roleName}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {member.allBranches ? (
                        <Badge variant="blue">All Branches</Badge>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {member.branchIds.length > 0 ? (
                            member.branchIds.map((id) => (
                              <Badge key={id} variant="neutral">
                                {branchNameMap.get(id) ?? "Branch"}
                              </Badge>
                            ))
                          ) : member.primaryBranchId ? (
                            <Badge variant="neutral">
                              {branchNameMap.get(member.primaryBranchId) ??
                                "Primary Branch"}
                            </Badge>
                          ) : (
                            <span className="text-xs text-slate-400">
                              Unassigned
                            </span>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          member.status === "active"
                            ? "emerald"
                            : member.status === "invited"
                              ? "amber"
                              : "red"
                        }
                      >
                        {member.status}
                      </Badge>
                    </TableCell>
                    {canManage ? (
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openEdit(member)}
                        >
                          <Edit3 className="size-3.5" />
                          Manage Access
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Invite Member Dialog */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Organization Member</DialogTitle>
            <DialogDescription>
              Assign an RBAC role and restrict access to specific branches or
              grant organization-wide visibility.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="inv-name">Full Name</Label>
                <Input
                  id="inv-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jordan Patel"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-email">Email</Label>
                <Input
                  id="inv-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jordan@org.com"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="inv-role">Assigned Role</Label>
              <Select value={roleId} onValueChange={setRoleId}>
                <SelectTrigger id="inv-role">
                  <SelectValue placeholder="Choose role" />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  All Branches Access
                </p>
                <p className="text-xs text-slate-500">
                  Allow access across all current and future branches.
                </p>
              </div>
              <Switch checked={allBranches} onCheckedChange={setAllBranches} />
            </div>

            {!allBranches ? (
              <div className="space-y-2">
                <Label>Allowed Branches</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {branches.map((branch) => {
                    const checked = selectedBranches.includes(branch.id);
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() =>
                          toggleBranch(branch.id, setSelectedBranches)
                        }
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                          checked
                            ? "border-violet-300 bg-violet-50 text-violet-900"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        <Check
                          className={`size-3.5 ${
                            checked ? "text-violet-600" : "opacity-20"
                          }`}
                        />
                        <span>
                          {branch.name} ({branch.code})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setInviteOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  "Send Invitation"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Access Dialog */}
      <Dialog
        open={Boolean(editMember)}
        onOpenChange={(open) => !open && setEditMember(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Manage Access · {editMember?.fullName}
            </DialogTitle>
            <DialogDescription>{editMember?.email}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateAccess} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-role">Role</Label>
                <Select value={editRoleId} onValueChange={setEditRoleId}>
                  <SelectTrigger id="edit-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-status">Membership Status</Label>
                <Select
                  value={editStatus}
                  onValueChange={(v) => setEditStatus(v as MemberStatus)}
                >
                  <SelectTrigger id="edit-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="invited">Invited</SelectItem>
                    <SelectItem value="suspended">Suspended</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  All Branches Access
                </p>
                <p className="text-xs text-slate-500">
                  Grants access to every branch in this organization.
                </p>
              </div>
              <Switch
                checked={editAllBranches}
                onCheckedChange={setEditAllBranches}
              />
            </div>

            {!editAllBranches ? (
              <div className="space-y-2">
                <Label>Allowed Branches</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {branches.map((branch) => {
                    const checked = editBranches.includes(branch.id);
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => toggleBranch(branch.id, setEditBranches)}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                          checked
                            ? "border-violet-300 bg-violet-50 text-violet-900"
                            : "border-slate-200 bg-white text-slate-600"
                        }`}
                      >
                        <Check
                          className={`size-3.5 ${
                            checked ? "text-violet-600" : "opacity-20"
                          }`}
                        />
                        <span>
                          {branch.name} ({branch.code})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditMember(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Access Changes"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
