import { describe, expect, it } from "vitest";
import {
  departmentSchema,
  employeeSchema,
  leaveRequestSchema,
  manualAttendanceSchema,
  shiftAssignmentSchema,
  shiftTemplateSchema,
} from "@/lib/validations/hr";

describe("Phase 2 Core HR Zod Validations", () => {
  it("validates department and employee payloads", () => {
    const dept = departmentSchema.safeParse({
      name: "Coaching & Floor",
      code: "coach",
    });
    expect(dept.success).toBe(true);
    if (dept.success) expect(dept.data.code).toBe("COACH");

    const emp = employeeSchema.safeParse({
      branchId: "11111111-1111-4111-8111-111111111111",
      employeeCode: "emp_101",
      firstName: "Jordan",
      lastName: "Patel",
      email: "jordan@aurafit.io",
      jobTitle: "Strength Coach",
      hireDate: "2026-12-08",
    });
    expect(emp.success).toBe(true);
    if (emp.success) expect(emp.data.employeeCode).toBe("EMP_101");
  });

  it("validates shift templates and shift assignments", () => {
    const tpl = shiftTemplateSchema.safeParse({
      name: "Morning Shift",
      code: "am",
      startTime: "06:00",
      endTime: "14:00",
      breakMinutes: 30,
      graceMinutes: 10,
    });
    expect(tpl.success).toBe(true);

    const assign = shiftAssignmentSchema.safeParse({
      branchId: "11111111-1111-4111-8111-111111111111",
      employeeId: "22222222-2222-4222-8222-222222222222",
      shiftDate: "2026-12-09",
      startTime: "06:00",
      endTime: "14:00",
    });
    expect(assign.success).toBe(true);
  });

  it("rejects leave requests where endDate precedes startDate", () => {
    const bad = leaveRequestSchema.safeParse({
      leaveTypeId: "11111111-1111-4111-8111-111111111111",
      startDate: "2026-12-15",
      endDate: "2026-12-12",
      reason: "Holiday",
    });
    expect(bad.success).toBe(false);
  });

  it("validates manual attendance records", () => {
    const ok = manualAttendanceSchema.safeParse({
      employeeId: "11111111-1111-4111-8111-111111111111",
      branchId: "22222222-2222-4222-8222-222222222222",
      attendanceDate: "2026-12-08",
      clockInTime: "09:00",
      clockOutTime: "17:30",
      breakMinutes: 30,
      status: "present",
    });
    expect(ok.success).toBe(true);
  });
});
