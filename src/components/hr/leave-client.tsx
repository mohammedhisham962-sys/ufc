"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  Loader2,
  Plus,
  X,
  Ban,
} from "lucide-react";
import {
  cancelLeaveRequestAction,
  createLeaveTypeAction,
  reviewLeaveRequestAction,
  submitLeaveRequestAction,
} from "@/app/actions/leave";
import { getAvailableLeaveDays } from "@/lib/hr/calculations";
import type { ColorToken, Database } from "@/types/database";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type LeaveTypeRow = Database["public"]["Tables"]["leave_types"]["Row"];
type LeaveBalanceRow = Database["public"]["Tables"]["leave_balances"]["Row"];
type LeaveRequestRow = Database["public"]["Tables"]["leave_requests"]["Row"];
type EmployeeRow = Database["public"]["Tables"]["employees"]["Row"];

interface LeaveClientProps {
  leaveTypes: LeaveTypeRow[];
  balances: LeaveBalanceRow[];
  requests: LeaveRequestRow[];
  employees: EmployeeRow[];
  selfEmployee: EmployeeRow | null;
  canApprove: boolean;
}

export function LeaveClient({
  leaveTypes,
  balances,
  requests,
  employees,
  selfEmployee,
  canApprove,
}: LeaveClientProps) {
  const router = useRouter();
  const [reqOpen, setReqOpen] = React.useState(false);
  const [typeOpen, setTypeOpen] = React.useState(false);

  const [reqForm, setReqForm] = React.useState({
    leaveTypeId: leaveTypes[0]?.id ?? "",
    employeeId: selfEmployee?.id ?? employees[0]?.id ?? "",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  const [typeForm, setTypeForm] = React.useState({
    name: "",
    code: "",
    annualAllowanceDays: 15,
    requiresApproval: true,
    isPaid: true,
    colorToken: "blue" as ColorToken,
  });

  const [pending, setPending] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const empMap = React.useMemo(() => {
    const map = new Map<string, EmployeeRow>();
    for (const e of employees) map.set(e.id, e);
    return map;
  }, [employees]);

  const typeMap = React.useMemo(() => {
    const map = new Map<string, LeaveTypeRow>();
    for (const t of leaveTypes) map.set(t.id, t);
    return map;
  }, [leaveTypes]);

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await submitLeaveRequestAction({
        leaveTypeId: reqForm.leaveTypeId,
        employeeId: canApprove ? reqForm.employeeId : undefined,
        startDate: reqForm.startDate,
        endDate: reqForm.endDate,
        reason: reqForm.reason,
      });
      if (!res.ok) {
        setFeedback({ type: "error", message: res.message ?? "Failed." });
        return;
      }
      setReqOpen(false);
      setReqForm((prev) => ({ ...prev, reason: "" }));
      setFeedback({ type: "success", message: res.message ?? "Submitted." });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleCreateType(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await createLeaveTypeAction(typeForm);
      if (!res.ok) {
        setFeedback({ type: "error", message: res.message ?? "Failed." });
        return;
      }
      setTypeOpen(false);
      setTypeForm({
        name: "",
        code: "",
        annualAllowanceDays: 15,
        requiresApproval: true,
        isPaid: true,
        colorToken: "blue",
      });
      setFeedback({ type: "success", message: res.message ?? "Created." });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleReview(
    requestId: string,
    decision: "approved" | "rejected"
  ) {
    const res = await reviewLeaveRequestAction({ requestId, decision });
    setFeedback({
      type: res.ok ? "success" : "error",
      message: res.message ?? "Updated.",
    });
    if (res.ok) router.refresh();
  }

  async function handleCancel(requestId: string) {
    const res = await cancelLeaveRequestAction(requestId);
    setFeedback({
      type: res.ok ? "success" : "error",
      message: res.message ?? "Cancelled.",
    });
    if (res.ok) router.refresh();
  }

  const selfBalances = selfEmployee
    ? balances.filter((b) => b.employee_id === selfEmployee.id)
    : [];

  return (
    <div className="space-y-6">
      {feedback ? (
        <Alert variant={feedback.type}>{feedback.message}</Alert>
      ) : null}

      {leaveTypes.length > 0 && selfEmployee ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {leaveTypes.map((lt) => {
            const bal = selfBalances.find((b) => b.leave_type_id === lt.id);
            const available = bal
              ? getAvailableLeaveDays({
                  allocated_days: Number(bal.allocated_days),
                  used_days: Number(bal.used_days),
                  pending_days: Number(bal.pending_days),
                })
              : Number(lt.annual_allowance_days);

            return (
              <Card key={lt.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">
                      {lt.name}
                    </span>
                    <Badge variant={lt.color_token} className="font-mono">
                      {lt.code}
                    </Badge>
                  </div>
                  <CardTitle className="text-2xl font-bold">
                    {available} days
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 text-xs text-slate-500">
                  Used: {bal?.used_days ?? 0} · Pending: {bal?.pending_days ?? 0}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      <Tabs defaultValue="requests">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="requests">
              Leave Requests ({requests.length})
            </TabsTrigger>
            <TabsTrigger value="policies">
              Policies ({leaveTypes.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap gap-2">
            {canApprove ? (
              <Button variant="outline" onClick={() => setTypeOpen(true)}>
                <Plus className="size-4" />
                Add Leave Policy
              </Button>
            ) : null}
            <Button
              onClick={() => setReqOpen(true)}
              disabled={leaveTypes.length === 0 || (!selfEmployee && !canApprove)}
            >
              <CalendarDays className="size-4" />
              Request Leave
            </Button>
          </div>
        </div>

        <TabsContent value="requests">
          {requests.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No leave requests"
              description={
                leaveTypes.length === 0
                  ? "Create a leave policy (e.g., Annual Leave, Sick Leave) first, then submit requests."
                  : "Submitted time-off requests and manager approvals appear here."
              }
            />
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Leave Requests ({requests.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Policy</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Days</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {requests.map((req) => {
                      const emp = empMap.get(req.employee_id);
                      const lt = typeMap.get(req.leave_type_id);
                      const isSelf = selfEmployee?.id === req.employee_id;

                      return (
                        <TableRow key={req.id}>
                          <TableCell>
                            <p className="font-semibold text-slate-900">
                              {emp
                                ? `${emp.first_name} ${emp.last_name}`
                                : "Employee"}
                            </p>
                            <p className="text-xs text-slate-500 truncate max-w-xs">
                              {req.reason}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge variant={lt?.color_token ?? "blue"}>
                              {lt?.name ?? "Leave"}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-700">
                            {req.start_date} → {req.end_date}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-900">
                            {req.total_days}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                req.status === "approved"
                                  ? "emerald"
                                  : req.status === "pending"
                                    ? "amber"
                                    : req.status === "rejected"
                                      ? "red"
                                      : "neutral"
                              }
                            >
                              {req.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {req.status === "pending" ? (
                              <div className="inline-flex items-center gap-1">
                                {canApprove ? (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() =>
                                        handleReview(req.id, "approved")
                                      }
                                    >
                                      <Check className="size-3.5 text-emerald-600" />
                                      Approve
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() =>
                                        handleReview(req.id, "rejected")
                                      }
                                    >
                                      <X className="size-3.5 text-red-600" />
                                      Reject
                                    </Button>
                                  </>
                                ) : null}
                                {isSelf ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleCancel(req.id)}
                                  >
                                    <Ban className="size-3.5" />
                                    Cancel
                                  </Button>
                                ) : null}
                              </div>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="policies">
          {leaveTypes.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No leave policies configured"
              description="Define Annual, Sick, Parental, or Unpaid leave policies with annual allowances."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {leaveTypes.map((lt) => (
                <Card key={lt.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base">{lt.name}</CardTitle>
                      <Badge variant={lt.color_token} className="font-mono">
                        {lt.code}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0 text-xs text-slate-600 space-y-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {lt.annual_allowance_days} days / year
                    </p>
                    <p>
                      {lt.is_paid ? "Paid" : "Unpaid"} ·{" "}
                      {lt.requires_approval
                        ? "Requires manager/HR approval"
                        : "Auto-approved"}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Request Leave Dialog */}
      <Dialog open={reqOpen} onOpenChange={setReqOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit Leave Request</DialogTitle>
            <DialogDescription>
              Available balances are verified before submission.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitRequest} className="space-y-4">
            {canApprove && employees.length > 0 ? (
              <div className="space-y-1.5">
                <Label htmlFor="lv-emp">Employee</Label>
                <Select
                  value={reqForm.employeeId}
                  onValueChange={(v) =>
                    setReqForm({ ...reqForm, employeeId: v })
                  }
                >
                  <SelectTrigger id="lv-emp">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.first_name} {e.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="lv-type">Leave Policy</Label>
              <Select
                value={reqForm.leaveTypeId}
                onValueChange={(v) => setReqForm({ ...reqForm, leaveTypeId: v })}
              >
                <SelectTrigger id="lv-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {leaveTypes.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name} ({t.annual_allowance_days}d)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lv-start">Start Date</Label>
                <Input
                  id="lv-start"
                  type="date"
                  required
                  value={reqForm.startDate}
                  onChange={(e) =>
                    setReqForm({ ...reqForm, startDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lv-end">End Date</Label>
                <Input
                  id="lv-end"
                  type="date"
                  required
                  value={reqForm.endDate}
                  onChange={(e) =>
                    setReqForm({ ...reqForm, endDate: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lv-reason">Reason</Label>
              <Input
                id="lv-reason"
                required
                value={reqForm.reason}
                onChange={(e) =>
                  setReqForm({ ...reqForm, reason: e.target.value })
                }
                placeholder="Family travel / medical appointment"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReqOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Request"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Leave Policy Dialog */}
      <Dialog open={typeOpen} onOpenChange={setTypeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Leave Policy</DialogTitle>
            <DialogDescription>
              Configure annual leave allowance and approval rules.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateType} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="lt-name">Policy Name</Label>
                <Input
                  id="lt-name"
                  required
                  value={typeForm.name}
                  onChange={(e) =>
                    setTypeForm({ ...typeForm, name: e.target.value })
                  }
                  placeholder="Annual Paid Leave"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="lt-code">Code</Label>
                <Input
                  id="lt-code"
                  required
                  value={typeForm.code}
                  onChange={(e) =>
                    setTypeForm({
                      ...typeForm,
                      code: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="ANNUAL"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lt-days">Annual Allowance (Days)</Label>
              <Input
                id="lt-days"
                type="number"
                min={0}
                max={365}
                required
                value={typeForm.annualAllowanceDays}
                onChange={(e) =>
                  setTypeForm({
                    ...typeForm,
                    annualAllowanceDays: Number(e.target.value),
                  })
                }
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <span className="text-sm font-medium text-slate-900">
                Requires Manager / HR Approval
              </span>
              <Switch
                checked={typeForm.requiresApproval}
                onCheckedChange={(v) =>
                  setTypeForm({ ...typeForm, requiresApproval: v })
                }
              />
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <span className="text-sm font-medium text-slate-900">
                Paid Leave Policy
              </span>
              <Switch
                checked={typeForm.isPaid}
                onCheckedChange={(v) => setTypeForm({ ...typeForm, isPaid: v })}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTypeOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                Create Policy
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
