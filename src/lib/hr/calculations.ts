import type { AttendanceStatus } from "@/types/database";

export function calculateWorkedMinutes(
  clockInIso: string,
  clockOutIso: string,
  breakMinutes = 0
): number {
  const start = new Date(clockInIso).getTime();
  const end = new Date(clockOutIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return 0;
  }
  const totalMinutes = Math.floor((end - start) / 60000);
  return Math.max(0, totalMinutes - Math.max(0, breakMinutes));
}

export function calculateOvertimeMinutes(
  workedMinutes: number,
  scheduledMinutes = 480
): number {
  if (workedMinutes <= scheduledMinutes) return 0;
  return workedMinutes - scheduledMinutes;
}

export function parseTimeToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function calculateShiftDurationMinutes(
  startTime: string,
  endTime: string,
  breakMinutes = 0
): number {
  const start = parseTimeToMinutes(startTime);
  let end = parseTimeToMinutes(endTime);
  if (end <= start) {
    // Overnight shift crosses midnight
    end += 24 * 60;
  }
  return Math.max(0, end - start - Math.max(0, breakMinutes));
}

export function determineAttendanceStatus(
  clockInDate: Date,
  shiftStartTime: string | null,
  graceMinutes = 10,
  timeZone = "UTC"
): AttendanceStatus {
  if (!shiftStartTime) return "present";
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone,
    });
    const parts = formatter.format(clockInDate).split(":");
    const actualMinutes = Number(parts[0]) * 60 + Number(parts[1]);
    const scheduledMinutes = parseTimeToMinutes(shiftStartTime);
    return actualMinutes > scheduledMinutes + graceMinutes ? "late" : "present";
  } catch {
    return "present";
  }
}

export function calculateLeaveDays(startDate: string, endDate: string): number {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 0;
  }
  if (end < start) return 0;
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86400000);
  return diffDays + 1;
}

export function getAvailableLeaveDays(balance: {
  allocated_days: number;
  used_days: number;
  pending_days: number;
}): number {
  return Math.max(
    0,
    Number(
      (
        balance.allocated_days -
        balance.used_days -
        balance.pending_days
      ).toFixed(2)
    )
  );
}

export function formatMinutesAsHours(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}
