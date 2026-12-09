import { z } from "zod";

export const departmentSchema = z.object({
  name: z.string().trim().min(2, "Department name must be at least 2 characters.").max(100),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,24}$/, "Code must be 2–24 uppercase letters, numbers, _ or -."),
  branchId: z.string().uuid().nullable().optional(),
  description: z.string().trim().max(240).optional().or(z.literal("")),
});

export const employeeSchema = z.object({
  branchId: z.string().uuid("Select a valid branch."),
  departmentId: z.string().uuid().nullable().optional(),
  userId: z.string().uuid().nullable().optional(),
  employeeCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,32}$/, "Employee code must be 2–32 characters (A-Z, 0-9, _, -)."),
  firstName: z.string().trim().min(1, "First name is required.").max(80),
  lastName: z.string().trim().min(1, "Last name is required.").max(80),
  email: z.string().trim().email("Enter a valid email address."),
  phone: z.string().trim().max(32).optional().or(z.literal("")),
  jobTitle: z.string().trim().min(2, "Job title is required.").max(120),
  employmentType: z
    .enum(["full_time", "part_time", "contract", "intern", "freelance"])
    .default("full_time"),
  status: z
    .enum(["onboarding", "active", "on_leave", "terminated"])
    .default("active"),
  hireDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format."),
  emergencyName: z.string().trim().max(100).optional().or(z.literal("")),
  emergencyPhone: z.string().trim().max(32).optional().or(z.literal("")),
});

export const shiftTemplateSchema = z.object({
  name: z.string().trim().min(2, "Shift name is required.").max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,24}$/, "Code must be 2–24 uppercase characters."),
  branchId: z.string().uuid().nullable().optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Invalid start time."),
  endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Invalid end time."),
  breakMinutes: z.coerce.number().int().min(0).max(240).default(30),
  graceMinutes: z.coerce.number().int().min(0).max(120).default(10),
  colorToken: z
    .enum(["violet", "blue", "lavender", "emerald", "amber"])
    .default("violet"),
});

export const shiftAssignmentSchema = z.object({
  branchId: z.string().uuid("Branch is required."),
  employeeId: z.string().uuid("Employee is required."),
  shiftTemplateId: z.string().uuid().nullable().optional(),
  shiftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid shift date."),
  startTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Invalid start time."),
  endTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Invalid end time."),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const manualAttendanceSchema = z.object({
  employeeId: z.string().uuid("Employee is required."),
  branchId: z.string().uuid("Branch is required."),
  attendanceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date."),
  clockInTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format."),
  clockOutTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Use HH:MM format.")
    .optional()
    .or(z.literal("")),
  breakMinutes: z.coerce.number().int().min(0).max(360).default(0),
  status: z
    .enum(["present", "late", "half_day", "absent", "on_leave"])
    .default("present"),
  notes: z.string().trim().max(240).optional().or(z.literal("")),
});

export const leaveTypeSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,24}$/),
  annualAllowanceDays: z.coerce.number().min(0).max(365),
  requiresApproval: z.boolean().default(true),
  isPaid: z.boolean().default(true),
  colorToken: z
    .enum(["violet", "blue", "lavender", "emerald", "amber"])
    .default("blue"),
});

export const leaveRequestSchema = z
  .object({
    leaveTypeId: z.string().uuid("Select a leave type."),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid start date."),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid end date."),
    reason: z.string().trim().min(3, "Please provide a brief reason.").max(400),
    employeeId: z.string().uuid().optional(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  });

export const reviewLeaveSchema = z.object({
  requestId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  reviewerNotes: z.string().trim().max(300).optional().or(z.literal("")),
});

export const ALLOWED_DOC_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
] as const;
export const MAX_DOC_FILE_SIZE_BYTES = 15 * 1024 * 1024;
