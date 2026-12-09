import { describe, expect, it } from "vitest";
import { registerOrganizationSchema } from "@/lib/validations/auth";
import { branchSchema } from "@/lib/validations/branch";
import { customRoleSchema, inviteMemberSchema } from "@/lib/validations/rbac";
import { updateOrganizationSchema } from "@/lib/validations/organization";

describe("Phase 1 Zod Validation Schemas", () => {
  it("validates organization registration input and rejects weak passwords or bad slugs", () => {
    const valid = registerOrganizationSchema.safeParse({
      fullName: "Maya Lin",
      email: "maya@aurafit.io",
      password: "Password123",
      organizationName: "Aura Fitness",
      organizationSlug: "aura-fitness",
      industry: "gym_fitness",
      hqBranchName: "Main Gym",
      hqBranchCode: "hq_01",
      timezone: "America/Chicago",
      currency: "USD",
    });

    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.hqBranchCode).toBe("HQ_01");
    }

    const invalid = registerOrganizationSchema.safeParse({
      fullName: "M",
      email: "not-an-email",
      password: "weak",
      organizationName: "A",
      organizationSlug: "Invalid Slug!",
      industry: "gym_fitness",
    });

    expect(invalid.success).toBe(false);
  });

  it("validates branch creation payloads", () => {
    const ok = branchSchema.safeParse({
      name: "Westside Studio",
      code: "west-02",
      is_headquarters: false,
      country: "US",
      timezone: "UTC",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.code).toBe("WEST-02");
    }

    const bad = branchSchema.safeParse({
      name: "X",
      code: "!",
      country: "US",
      timezone: "UTC",
    });
    expect(bad.success).toBe(false);
  });

  it("requires at least one permission for custom RBAC roles", () => {
    const emptyPerms = customRoleSchema.safeParse({
      name: "Trainer Lead",
      slug: "trainer_lead",
      scope: "branch",
      permissionKeys: [],
    });
    expect(emptyPerms.success).toBe(false);

    const valid = customRoleSchema.safeParse({
      name: "Trainer Lead",
      slug: "trainer_lead",
      scope: "branch",
      permissionKeys: ["gym_members:read", "gym_workouts:manage"],
    });
    expect(valid.success).toBe(true);
  });

  it("validates member invitation UUIDs and organization settings", () => {
    const invite = inviteMemberSchema.safeParse({
      email: "alex@org.com",
      fullName: "Alex Rivera",
      roleId: "11111111-1111-4111-8111-111111111111",
      allBranches: true,
    });
    expect(invite.success).toBe(true);

    const org = updateOrganizationSchema.safeParse({
      name: "Nova Tech",
      website: "https://novatech.dev",
      timezone: "UTC",
      currency: "EUR",
    });
    expect(org.success).toBe(true);
  });
});
