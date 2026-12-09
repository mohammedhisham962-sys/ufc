"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CheckCircle2, Clock, Loader2, Plus } from "lucide-react";
import {
  assignShiftAction,
  createShiftTemplateAction,
  updateShiftStatusAction,
} from "@/app/actions/shifts";
import { calculateShiftDurationMinutes, formatMinutesAsHours } from "@/lib/hr/calculations";
import type { ColorToken, Database, ShiftStatus } from "@/types/database";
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

type BranchRow = Database["public"]["Tables"]["branches"]["Row"];
type EmployeeRow = Database["public"]["Tables"]["employees"]["Row"];
type ShiftTemplateRow = Database["public"]["Tables"]["shift_templates"]["Row"];
type ShiftAssignmentRow = Database["public"]["Tables"]["shift_assignments"]["Row"];

interface ShiftsClientProps {
  templates: ShiftTemplateRow[];
  assignments: ShiftAssignmentRow[];
  employees: EmployeeRow[];
  branches: BranchRow[];
  activeBranchId: string | "all" | null;
  canManage: boolean;
}

export function ShiftsClient({
  templates,
  assignments,
  employees,
  branches,
  activeBranchId,
  canManage,
}: ShiftsClientProps) {
  const router = useRouter();
  const [tplDialogOpen, setTplDialogOpen] = React.useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = React.useState(false);

  const defaultBranch =
    activeBranchId && activeBranchId !== "all"
      ? activeBranchId
      : (branches[0]?.id ?? "");

  const [tplForm, setTplForm] = React.useState({
    name: "",
    code: "",
    startTime: "09:00",
    endTime: "17:00",
    breakMinutes: 30,
    graceMinutes: 10,
    colorToken: "violet" as ColorToken,
  });

  const [assignForm, setAssignForm] = React.useState({
    branchId: defaultBranch,
    employeeId: employees[0]?.id ?? "",
    shiftTemplateId: templates[0]?.id ?? "",
    shiftDate: new Date().toISOString().slice(0, 10),
    startTime: templates[0]?.start_time?.slice(0, 5) ?? "09:00",
    endTime: templates[0]?.end_time?.slice(0, 5) ?? "17:00",
    notes: "",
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

  const branchMap = React.useMemo(() => {
    const map = new Map<string, BranchRow>();
    for (const b of branches) map.set(b.id, b);
    return map;
  }, [branches]);

  function handleSelectTemplate(templateId: string) {
    const tpl = templates.find((t) => t.id === templateId);
    setAssignForm((prev) => ({
      ...prev,
      shiftTemplateId: templateId === "custom" ? "" : templateId,
      startTime: tpl ? tpl.start_time.slice(0, 5) : prev.startTime,
      endTime: tpl ? tpl.end_time.slice(0, 5) : prev.endTime,
    }));
  }

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await createShiftTemplateAction(tplForm);
      if (!res.ok) {
        setFeedback({ type: "error", message: res.message ?? "Failed." });
        return;
      }
      setTplDialogOpen(false);
      setTplForm({
        name: "",
        code: "",
        startTime: "09:00",
        endTime: "17:00",
        breakMinutes: 30,
        graceMinutes: 10,
        colorToken: "violet",
      });
      setFeedback({ type: "success", message: res.message ?? "Created." });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleAssignShift(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await assignShiftAction({
        ...assignForm,
        shiftTemplateId: assignForm.shiftTemplateId || null,
      });
      if (!res.ok) {
        setFeedback({ type: "error", message: res.message ?? "Failed." });
        return;
      }
      setAssignDialogOpen(false);
      setFeedback({ type: "success", message: res.message ?? "Assigned." });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleStatusChange(id: string, status: ShiftStatus) {
    const res = await updateShiftStatusAction(id, status);
    setFeedback({
      type: res.ok ? "success" : "error",
      message: res.message ?? "Updated.",
    });
    if (res.ok) router.refresh();
  }

  return (
    <div className="space-y-5">
      {feedback ? (
        <Alert variant={feedback.type}>{feedback.message}</Alert>
      ) : null}

      <Tabs defaultValue="roster">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="roster">
              Shift Roster ({assignments.length})
            </TabsTrigger>
            <TabsTrigger value="templates">
              Templates ({templates.length})
            </TabsTrigger>
          </TabsList>

          {canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setTplDialogOpen(true)}>
                <Plus className="size-4" />
                New Template
              </Button>
              <Button
                onClick={() => setAssignDialogOpen(true)}
                disabled={employees.length === 0}
              >
                <CalendarClock className="size-4" />
                Assign Shift
              </Button>
            </div>
          ) : null}
        </div>

        <TabsContent value="roster">
          {assignments.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No shifts scheduled"
              description="Assign shifts to branch employees using templates or custom hours."
            />
          ) : (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Scheduled Shifts ({assignments.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Branch</TableHead>
                      <TableHead>Hours</TableHead>
                      <TableHead>Status</TableHead>
                      {canManage ? (
                        <TableHead className="text-right">Actions</TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {assignments.map((item) => {
                      const emp = empMap.get(item.employee_id);
                      const branch = branchMap.get(item.branch_id);
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="font-mono text-xs font-medium text-slate-800">
                            {item.shift_date}
                          </TableCell>
                          <TableCell>
                            <p className="font-semibold text-slate-900">
                              {emp
                                ? `${emp.first_name} ${emp.last_name}`
                                : "Employee"}
                            </p>
                            <p className="text-xs text-slate-500">
                              {emp?.job_title ?? ""}
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge variant="blue">
                              {branch?.name ?? "Branch"}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs text-slate-700">
                            {item.start_time.slice(0, 5)} –{" "}
                            {item.end_time.slice(0, 5)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                item.status === "completed"
                                  ? "emerald"
                                  : item.status === "scheduled"
                                    ? "violet"
                                    : item.status === "missed"
                                      ? "red"
                                      : "neutral"
                              }
                            >
                              {item.status}
                            </Badge>
                          </TableCell>
                          {canManage ? (
                            <TableCell className="text-right">
                              {item.status === "scheduled" ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() =>
                                    handleStatusChange(item.id, "completed")
                                  }
                                >
                                  <CheckCircle2 className="size-3.5" />
                                  Complete
                                </Button>
                              ) : null}
                            </TableCell>
                          ) : null}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="templates">
          {templates.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No shift templates yet"
              description="Create reusable morning, evening, or split-shift templates for your branches."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {templates.map((tpl) => {
                const netMins = calculateShiftDurationMinutes(
                  tpl.start_time,
                  tpl.end_time,
                  tpl.break_minutes
                );
                return (
                  <Card key={tpl.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-base">{tpl.name}</CardTitle>
                        <Badge variant={tpl.color_token} className="font-mono">
                          {tpl.code}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0 text-xs text-slate-600 space-y-1.5">
                      <p className="font-mono text-sm font-semibold text-slate-900">
                        {tpl.start_time.slice(0, 5)} – {tpl.end_time.slice(0, 5)}
                      </p>
                      <p>
                        Net: {formatMinutesAsHours(netMins)} · Break:{" "}
                        {tpl.break_minutes}m · Grace: {tpl.grace_minutes}m
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* New Template Dialog */}
      <Dialog open={tplDialogOpen} onOpenChange={setTplDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Shift Template</DialogTitle>
            <DialogDescription>
              Reusable shift hours with break and grace-period rules.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateTemplate} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tpl-name">Shift Name</Label>
                <Input
                  id="tpl-name"
                  required
                  value={tplForm.name}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, name: e.target.value })
                  }
                  placeholder="Morning Floor Shift"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-code">Code</Label>
                <Input
                  id="tpl-code"
                  required
                  value={tplForm.code}
                  onChange={(e) =>
                    setTplForm({
                      ...tplForm,
                      code: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="AM-01"
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="tpl-start">Start</Label>
                <Input
                  id="tpl-start"
                  type="time"
                  required
                  value={tplForm.startTime}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, startTime: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-end">End</Label>
                <Input
                  id="tpl-end"
                  type="time"
                  required
                  value={tplForm.endTime}
                  onChange={(e) =>
                    setTplForm({ ...tplForm, endTime: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-break">Break (m)</Label>
                <Input
                  id="tpl-break"
                  type="number"
                  min={0}
                  max={240}
                  value={tplForm.breakMinutes}
                  onChange={(e) =>
                    setTplForm({
                      ...tplForm,
                      breakMinutes: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-grace">Grace (m)</Label>
                <Input
                  id="tpl-grace"
                  type="number"
                  min={0}
                  max={120}
                  value={tplForm.graceMinutes}
                  onChange={(e) =>
                    setTplForm({
                      ...tplForm,
                      graceMinutes: Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setTplDialogOpen(false)}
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
                  "Create Template"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Assign Shift Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Employee Shift</DialogTitle>
            <DialogDescription>
              Schedule an employee for a branch shift date.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAssignShift} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="asg-emp">Employee</Label>
                <Select
                  value={assignForm.employeeId}
                  onValueChange={(v) =>
                    setAssignForm({ ...assignForm, employeeId: v })
                  }
                >
                  <SelectTrigger id="asg-emp">
                    <SelectValue placeholder="Choose employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.first_name} {emp.last_name} ({emp.employee_code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="asg-branch">Branch</Label>
                <Select
                  value={assignForm.branchId}
                  onValueChange={(v) =>
                    setAssignForm({ ...assignForm, branchId: v })
                  }
                >
                  <SelectTrigger id="asg-branch">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="asg-tpl">Template (Optional)</Label>
                <Select
                  value={assignForm.shiftTemplateId || "custom"}
                  onValueChange={handleSelectTemplate}
                >
                  <SelectTrigger id="asg-tpl">
                    <SelectValue placeholder="Custom hours" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="custom">Custom Hours</SelectItem>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} ({t.start_time.slice(0, 5)}–
                        {t.end_time.slice(0, 5)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="asg-date">Shift Date</Label>
                <Input
                  id="asg-date"
                  type="date"
                  required
                  value={assignForm.shiftDate}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, shiftDate: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="asg-start">Start Time</Label>
                <Input
                  id="asg-start"
                  type="time"
                  required
                  value={assignForm.startTime}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, startTime: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="asg-end">End Time</Label>
                <Input
                  id="asg-end"
                  type="time"
                  required
                  value={assignForm.endTime}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, endTime: e.target.value })
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssignDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                Assign Shift
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
