import { describe, expect, it } from "vitest";
import {
  calculateLeaveDays,
  calculateOvertimeMinutes,
  calculateShiftDurationMinutes,
  calculateWorkedMinutes,
  determineAttendanceStatus,
  formatMinutesAsHours,
  getAvailableLeaveDays,
} from "@/lib/hr/calculations";

describe("Phase 2 HR Domain Calculations", () => {
  it("calculates net worked minutes minus breaks", () => {
    const mins = calculateWorkedMinutes(
      "2026-12-08T09:00:00Z",
      "2026-12-08T17:30:00Z",
      30
    );
    expect(mins).toBe(480);
    expect(formatMinutesAsHours(mins)).toBe("8h 00m");
  });

  it("handles invalid or reversed clock timestamps safely", () => {
    expect(
      calculateWorkedMinutes("2026-12-08T17:00:00Z", "2026-12-08T09:00:00Z", 0)
    ).toBe(0);
  });

  it("calculates overtime beyond scheduled shift duration", () => {
    expect(calculateOvertimeMinutes(480, 480)).toBe(0);
    expect(calculateOvertimeMinutes(545, 480)).toBe(65);
  });

  it("handles overnight shifts when computing shift duration", () => {
    // 22:00 to 06:00 next day = 8h (480m) minus 30m break = 450m
    expect(calculateShiftDurationMinutes("22:00", "06:00", 30)).toBe(450);
  });

  it("detects on-time vs late clock-in based on shift start and grace minutes", () => {
    expect(
      determineAttendanceStatus(
        new Date("2026-12-08T09:08:00Z"),
        "09:00",
        10,
        "UTC"
      )
    ).toBe("present");

    expect(
      determineAttendanceStatus(
        new Date("2026-12-08T09:15:00Z"),
        "09:00",
        10,
        "UTC"
      )
    ).toBe("late");
  });

  it("calculates inclusive leave days and remaining available balances", () => {
    expect(calculateLeaveDays("2026-12-10", "2026-12-10")).toBe(1);
    expect(calculateLeaveDays("2026-12-10", "2026-12-14")).toBe(5);
    expect(calculateLeaveDays("2026-12-14", "2026-12-10")).toBe(0);

    expect(
      getAvailableLeaveDays({
        allocated_days: 15,
        used_days: 4,
        pending_days: 2.5,
      })
    ).toBe(8.5);
  });
});
