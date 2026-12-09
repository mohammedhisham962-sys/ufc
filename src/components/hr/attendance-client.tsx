"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Clock, Loader2, LogIn, LogOut, Plus } from "lucide-react";
import {
  clockInAction,
  clockOutAction,
  upsertManualAttendanceAction,
} from "@/app/actions/attendance";
import { formatMinutesAsHours } from "@/lib/hr/calculations";
import { formatDateTime } from "@/lib/utils";
import type { AttendanceStatus, Database } from "@/types/database";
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

type AttendanceRow = Database["public"]["Tables"]["attendance_records"]["Row"];
type EmployeeRow = Database["public"]["Tables"]["employees"]["Row"];
type BranchRow = Database["public"]["Tables"]["branches"]["Row"];

interface AttendanceClientProps {
  records: AttendanceRow[];
  employees: EmployeeRow[];
  branches: BranchRow[];
  selfEmployee: EmployeeRow | null;
  todaySelfRecord: AttendanceRow | null;
  timezone: string;
  canManage: boolean;
}

export function AttendanceClient({
  records,
  employees,
  branches,
  selfEmployee,
  todaySelfRecord,
  timezone,
  canManage,
}: AttendanceClientProps) {
  const router = useRouter();
  const [manualOpen, setManualOpen] = React.useState(false);
  const [breakMins, setBreakMins] = React.useState(0);
  const [manualForm, setManualForm] = React.useState({
    employeeId: employees[0]?.id ?? "",
    branchId: employees[0]?.branch_id ?? branches[0]?.id ?? "",
    attendanceDate: new Date().toISOString().slice(0, 10),
    clockInTime: "09:00",
    clockOutTime: "17:30",
    breakMinutes: 30,
    status: "present" as AttendanceStatus,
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

  async function handleClockIn() {
    setPending(true);
    setFeedback(null);
    try {
      const res = await clockInAction();
      setFeedback({
        type: res.ok ? "success" : "error",
        message: res.message ?? "Clock-in processed.",
      });
      if (res.ok) router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleClockOut() {
    setPending(true);
    setFeedback(null);
    try {
      const res = await clockOutAction(breakMins);
      setFeedback({
        type: res.ok ? "success" : "error",
        message: res.message ?? "Clock-out processed.",
      });
      if (res.ok) router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleManualSave(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setFeedback(null);
    try {
      const res = await upsertManualAttendanceAction(manualForm);
      if (!res.ok) {
        setFeedback({ type: "error", message: res.message ?? "Failed." });
        return;
      }
      setManualOpen(false);
      setFeedback({ type: "success", message: res.message ?? "Saved." });
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      {feedback ? (
        <Alert variant={feedback.type}>{feedback.message}</Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle>Today&apos;s Time Clock</CardTitle>
                <CardDescription>
                  {selfEmployee
                    ? `Signed in as ${selfEmployee.first_name} ${selfEmployee.last_name} (${selfEmployee.employee_code})`
                    : "Link your user email to an Employee profile in Employees to enable self-service clock-in."}
                </CardDescription>
              </div>
              {selfEmployee ? (
                <div className="flex flex-wrap items-center gap-2">
                  {!todaySelfRecord?.clock_in_at ? (
                    <Button onClick={handleClockIn} disabled={pending}>
                      {pending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <LogIn className="size-4" />
                      )}
                      Clock In
                    </Button>
                  ) : !todaySelfRecord.clock_out_at ? (
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        max={240}
                        value={breakMins}
                        onChange={(e) => setBreakMins(Number(e.target.value))}
                        className="w-24 h-9"
                        aria-label="Break minutes"
                        title="Break minutes"
                      />
                      <Button
                        variant="secondary"
                        onClick={handleClockOut}
                        disabled={pending}
                      >
                        {pending ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <LogOut className="size-4" />
                        )}
                        Clock Out
                      </Button>
                    </div>
                  ) : (
                    <Badge variant="emerald">
                      Completed ·{" "}
                      {formatMinutesAsHours(todaySelfRecord.worked_minutes)}
                    </Badge>
                  )}
                </div>
              ) : null}
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">Manager Actions</CardTitle>
              <CardDescription>
                Record or correct attendance entries
              </CardDescription>
            </div>
            {canManage ? (
              <Button
                size="sm"
                onClick={() => setManualOpen(true)}
                disabled={employees.length === 0}
              >
                <Plus className="size-4" />
                Log Entry
              </Button>
            ) : null}
          </CardHeader>
        </Card>
      </div>

      {records.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No attendance records yet"
          description="Clock in using the self-service time clock or log attendance entries for your branch staff."
        />
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Attendance Log ({records.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Clock In / Out</TableHead>
                  <TableHead>Worked</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((rec) => {
                  const emp = empMap.get(rec.employee_id);
                  const branch = branchMap.get(rec.branch_id);
                  return (
                    <TableRow key={rec.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {rec.attendance_date}
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-slate-900">
                          {emp
                            ? `${emp.first_name} ${emp.last_name}`
                            : "Employee"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {rec.source.replace("_", " ")}
                        </p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="blue">
                          {branch?.name ?? "Branch"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        <div>
                          In:{" "}
                          {rec.clock_in_at
                            ? formatDateTime(rec.clock_in_at, timezone)
                            : "—"}
                        </div>
                        <div>
                          Out:{" "}
                          {rec.clock_out_at
                            ? formatDateTime(rec.clock_out_at, timezone)
                            : "Active"}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        <div>{formatMinutesAsHours(rec.worked_minutes)}</div>
                        {rec.overtime_minutes > 0 ? (
                          <div className="text-violet-700">
                            +{formatMinutesAsHours(rec.overtime_minutes)} OT
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            rec.status === "present"
                              ? "emerald"
                              : rec.status === "late"
                                ? "amber"
                                : rec.status === "absent"
                                  ? "red"
                                  : "blue"
                          }
                        >
                          {rec.status.replace("_", " ")}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record / Adjust Attendance</DialogTitle>
            <DialogDescription>
              Updates or creates a daily attendance entry with calculated
              worked & overtime minutes.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleManualSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="att-emp">Employee</Label>
                <Select
                  value={manualForm.employeeId}
                  onValueChange={(v) => {
                    const emp = empMap.get(v);
                    setManualForm({
                      ...manualForm,
                      employeeId: v,
                      branchId: emp?.branch_id ?? manualForm.branchId,
                    });
                  }}
                >
                  <SelectTrigger id="att-emp">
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
              <div className="space-y-1.5">
                <Label htmlFor="att-date">Date</Label>
                <Input
                  id="att-date"
                  type="date"
                  required
                  value={manualForm.attendanceDate}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      attendanceDate: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="att-in">Clock In</Label>
                <Input
                  id="att-in"
                  type="time"
                  required
                  value={manualForm.clockInTime}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      clockInTime: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="att-out">Clock Out</Label>
                <Input
                  id="att-out"
                  type="time"
                  value={manualForm.clockOutTime}
                  onChange={(e) =>
                    setManualForm({
                      ...manualForm,
                      clockOutTime: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="att-status">Status</Label>
                <Select
                  value={manualForm.status}
                  onValueChange={(v) =>
                    setManualForm({
                      ...manualForm,
                      status: v as AttendanceStatus,
                    })
                  }
                >
                  <SelectTrigger id="att-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="present">Present</SelectItem>
                    <SelectItem value="late">Late</SelectItem>
                    <SelectItem value="half_day">Half Day</SelectItem>
                    <SelectItem value="absent">Absent</SelectItem>
                    <SelectItem value="on_leave">On Leave</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setManualOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                Save Attendance
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
