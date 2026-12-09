import { describe, expect, it } from "vitest";
import {
  buildDefaultModulesForIndustry,
  getIndustryDefinition,
  INDUSTRIES,
  isGymIndustry,
} from "@/lib/rbac/modules";

describe("Industry & Configurable Module Registry", () => {
  it("supports all requested business verticals", () => {
    const ids = INDUSTRIES.map((i) => i.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "gym_fitness",
        "it_software",
        "startup",
        "agency",
        "retail",
        "healthcare",
        "education",
        "other",
      ])
    );
  });

  it("enables Gym Suite modules by default ONLY for gym_fitness", () => {
    const gymMods = buildDefaultModulesForIndustry("gym_fitness");
    const itMods = buildDefaultModulesForIndustry("it_software");
    const hospitalMods = buildDefaultModulesForIndustry("healthcare");

    const gymEnabled = new Set(
      gymMods.filter((m) => m.enabled).map((m) => m.module_key)
    );
    const itEnabled = new Set(
      itMods.filter((m) => m.enabled).map((m) => m.module_key)
    );
    const hospitalEnabled = new Set(
      hospitalMods.filter((m) => m.enabled).map((m) => m.module_key)
    );

    expect(gymEnabled.has("gym_members")).toBe(true);
    expect(gymEnabled.has("gym_workouts")).toBe(true);
    expect(itEnabled.has("gym_members")).toBe(false);
    expect(itEnabled.has("gym_workouts")).toBe(false);
    expect(hospitalEnabled.has("gym_members")).toBe(false);
    expect(hospitalEnabled.has("healthcare_credentials")).toBe(true);
  });

  it("always keeps core mandatory modules enabled", () => {
    for (const industry of INDUSTRIES) {
      const mods = buildDefaultModulesForIndustry(industry.id);
      const map = new Map(mods.map((m) => [m.module_key, m.enabled]));
      expect(map.get("core_hr")).toBe(true);
      expect(map.get("branches")).toBe(true);
      expect(map.get("rbac")).toBe(true);
    }
  });

  it("identifies gym industry accurately", () => {
    expect(isGymIndustry("gym_fitness")).toBe(true);
    expect(isGymIndustry("it_software")).toBe(false);
    expect(getIndustryDefinition("it_software").label).toContain("IT");
  });
});
