import { describe, expect, it } from "vitest";
import {
  canAccessBranch,
  formatRoleBadgeTone,
  hasAllPermissions,
  hasPermission,
  PERMISSIONS,
} from "@/lib/rbac/permissions";

describe("RBAC Permission Engine", () => {
  it("grants single permission when present", () => {
    const perms = [PERMISSIONS.ORG_READ, PERMISSIONS.BRANCHES_READ];
    expect(hasPermission(perms, PERMISSIONS.BRANCHES_READ)).toBe(true);
    expect(hasPermission(perms, PERMISSIONS.BRANCHES_CREATE)).toBe(false);
  });

  it("supports array OR check in hasPermission and AND check in hasAllPermissions", () => {
    const perms = [PERMISSIONS.TEAM_INVITE];
    expect(
      hasPermission(perms, [PERMISSIONS.TEAM_INVITE, PERMISSIONS.TEAM_MANAGE])
    ).toBe(true);
    expect(
      hasAllPermissions(perms, [PERMISSIONS.TEAM_INVITE, PERMISSIONS.TEAM_MANAGE])
    ).toBe(false);
  });

  it("allows Super Admin bypass only when explicitly marked isSuperAdmin", () => {
    expect(hasPermission([], PERMISSIONS.MODULES_MANAGE, false)).toBe(false);
    expect(hasPermission([], PERMISSIONS.MODULES_MANAGE, true)).toBe(true);
  });

  it("enforces branch isolation for branch-scoped members", () => {
    const scopedMember = {
      allBranches: false,
      primaryBranchId: "branch-a",
      assignedBranchIds: ["branch-b"],
    };

    expect(canAccessBranch(scopedMember, "branch-a")).toBe(true);
    expect(canAccessBranch(scopedMember, "branch-b")).toBe(true);
    expect(canAccessBranch(scopedMember, "branch-c")).toBe(false);
  });

  it("allows all branches when allBranches=true or super admin", () => {
    const orgWideMember = {
      allBranches: true,
      primaryBranchId: null,
      assignedBranchIds: [],
    };
    expect(canAccessBranch(orgWideMember, "any-branch")).toBe(true);
  });

  it("maps role slugs to Soft Aurora badge tones", () => {
    expect(formatRoleBadgeTone("org_owner")).toBe("violet");
    expect(formatRoleBadgeTone("hr_admin")).toBe("blue");
    expect(formatRoleBadgeTone("gym_trainer")).toBe("lavender");
    expect(formatRoleBadgeTone("employee")).toBe("neutral");
  });
});
