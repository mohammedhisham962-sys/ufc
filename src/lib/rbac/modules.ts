import type { IndustryType } from "@/types/database";

export interface IndustryDefinition {
  id: IndustryType;
  label: string;
  tagline: string;
  accentLabel: string;
  defaultModules: string[];
  recommendedRoles: string[];
}

export interface ModuleDefinition {
  key: string;
  name: string;
  description: string;
  category: "core" | "hr_operations" | "finance_growth" | "industry_gym" | "industry_vertical";
  mandatory: boolean;
  phase: 1 | 2 | 3 | 4 | 5;
  recommendedFor?: IndustryType[];
}

export const INDUSTRIES: readonly IndustryDefinition[] = [
  {
    id: "gym_fitness",
    label: "Gyms & Fitness Centers",
    tagline: "Staff HR + members, memberships, trainers, workout plans & check-ins",
    accentLabel: "Gym Suite Ready",
    defaultModules: [
      "core_hr",
      "branches",
      "rbac",
      "attendance",
      "leave",
      "shifts",
      "payroll",
      "expenses",
      "assets",
      "analytics",
      "notifications",
      "gym_members",
      "gym_memberships",
      "gym_trainers",
      "gym_workouts",
      "gym_attendance",
    ],
    recommendedRoles: ["org_owner", "hr_admin", "manager", "accountant", "gym_trainer", "front_desk", "employee"],
  },
  {
    id: "it_software",
    label: "IT & Software Companies",
    tagline: "Multi-office engineering teams, leave, payroll, assets & performance",
    accentLabel: "Tech Ready",
    defaultModules: [
      "core_hr",
      "branches",
      "rbac",
      "attendance",
      "leave",
      "shifts",
      "payroll",
      "recruitment",
      "performance",
      "expenses",
      "assets",
      "analytics",
      "notifications",
    ],
    recommendedRoles: ["org_owner", "hr_admin", "manager", "accountant", "employee"],
  },
  {
    id: "startup",
    label: "Startups & Scale-ups",
    tagline: "Fast onboarding, lean HR, equity/asset tracking & hiring pipelines",
    accentLabel: "Agile Ready",
    defaultModules: [
      "core_hr",
      "branches",
      "rbac",
      "attendance",
      "leave",
      "payroll",
      "recruitment",
      "performance",
      "expenses",
      "assets",
      "analytics",
      "notifications",
    ],
    recommendedRoles: ["org_owner", "hr_admin", "manager", "accountant", "employee"],
  },
  {
    id: "agency",
    label: "Agencies & Studios",
    tagline: "Creative teams, multi-city studios, expenses, shifts & appraisals",
    accentLabel: "Studio Ready",
    defaultModules: [
      "core_hr",
      "branches",
      "rbac",
      "attendance",
      "leave",
      "shifts",
      "payroll",
      "recruitment",
      "performance",
      "expenses",
      "analytics",
      "notifications",
    ],
    recommendedRoles: ["org_owner", "hr_admin", "manager", "accountant", "employee"],
  },
  {
    id: "retail",
    label: "Retail & Multi-Store",
    tagline: "Store-level branches, shift rosters, store managers & floor attendance",
    accentLabel: "Multi-Store",
    defaultModules: [
      "core_hr",
      "branches",
      "rbac",
      "attendance",
      "leave",
      "shifts",
      "payroll",
      "expenses",
      "assets",
      "analytics",
      "notifications",
      "retail_pos_shifts",
    ],
    recommendedRoles: ["org_owner", "hr_admin", "store_manager", "accountant", "employee"],
  },
  {
    id: "healthcare",
    label: "Hospitals & Clinics",
    tagline: "24/7 clinical rosters, credential compliance & multi-clinic branches",
    accentLabel: "Clinical Ready",
    defaultModules: [
      "core_hr",
      "branches",
      "rbac",
      "attendance",
      "leave",
      "shifts",
      "payroll",
      "recruitment",
      "performance",
      "assets",
      "analytics",
      "notifications",
      "healthcare_credentials",
    ],
    recommendedRoles: ["org_owner", "hr_admin", "manager", "clinician", "accountant", "employee"],
  },
  {
    id: "education",
    label: "Educational Institutions",
    tagline: "Campuses, faculty workloads, academic leave & institutional payroll",
    accentLabel: "Campus Ready",
    defaultModules: [
      "core_hr",
      "branches",
      "rbac",
      "attendance",
      "leave",
      "shifts",
      "payroll",
      "recruitment",
      "performance",
      "assets",
      "analytics",
      "notifications",
      "education_terms",
    ],
    recommendedRoles: ["org_owner", "hr_admin", "manager", "faculty", "accountant", "employee"],
  },
  {
    id: "other",
    label: "Other Organizations",
    tagline: "Customizable universal HRMS tailored to your exact workflows",
    accentLabel: "Modular",
    defaultModules: [
      "core_hr",
      "branches",
      "rbac",
      "attendance",
      "leave",
      "shifts",
      "payroll",
      "expenses",
      "assets",
      "analytics",
      "notifications",
    ],
    recommendedRoles: ["org_owner", "hr_admin", "manager", "accountant", "employee"],
  },
] as const;

export const MODULE_CATALOG: readonly ModuleDefinition[] = [
  {
    key: "core_hr",
    name: "Organization & Core HR",
    description: "Tenant isolation, organization profile, and employee directory foundation.",
    category: "core",
    mandatory: true,
    phase: 1,
  },
  {
    key: "branches",
    name: "Multi-Branch Management",
    description: "Manage headquarters, regional offices, gyms, clinics, or stores.",
    category: "core",
    mandatory: true,
    phase: 1,
  },
  {
    key: "rbac",
    name: "Role-Based Access Control",
    description: "System, industry, and custom roles with branch-scoped permissions & audit logs.",
    category: "core",
    mandatory: true,
    phase: 1,
  },
  {
    key: "attendance",
    name: "Staff Attendance",
    description: "Daily check-ins, branch verification, and overtime tracking.",
    category: "hr_operations",
    mandatory: false,
    phase: 2,
  },
  {
    key: "leave",
    name: "Leave Management",
    description: "Leave policies, balances, and multi-stage approval workflows.",
    category: "hr_operations",
    mandatory: false,
    phase: 2,
  },
  {
    key: "shifts",
    name: "Shift Scheduling",
    description: "Shift templates, weekly rosters, and branch coverage planning.",
    category: "hr_operations",
    mandatory: false,
    phase: 2,
  },
  {
    key: "payroll",
    name: "Payroll & Compensation",
    description: "Salary structures, pay runs, deductions, and payslip generation.",
    category: "finance_growth",
    mandatory: false,
    phase: 3,
  },
  {
    key: "expenses",
    name: "Expenses & Reimbursements",
    description: "Receipt uploads, claim approvals, and reimbursement tracking.",
    category: "finance_growth",
    mandatory: false,
    phase: 3,
  },
  {
    key: "assets",
    name: "Asset Management",
    description: "Hardware, equipment, and branch asset assignment lifecycle.",
    category: "finance_growth",
    mandatory: false,
    phase: 3,
  },
  {
    key: "recruitment",
    name: "Recruitment & ATS",
    description: "Job postings, applicant pipeline, interviews, and hiring.",
    category: "finance_growth",
    mandatory: false,
    phase: 4,
  },
  {
    key: "performance",
    name: "Performance & OKRs",
    description: "Goal tracking, appraisal cycles, and manager reviews.",
    category: "finance_growth",
    mandatory: false,
    phase: 4,
  },
  {
    key: "analytics",
    name: "Analytics & Reports",
    description: "Cross-branch HR metrics, charts, and executive exports.",
    category: "finance_growth",
    mandatory: false,
    phase: 4,
  },
  {
    key: "notifications",
    name: "Notifications Center",
    description: "Real-time workspace alerts, approvals, and reminders.",
    category: "core",
    mandatory: false,
    phase: 4,
  },
  {
    key: "gym_members",
    name: "Gym Members Directory",
    description: "Member profiles, fitness goals, emergency contacts, and status.",
    category: "industry_gym",
    mandatory: false,
    phase: 5,
    recommendedFor: ["gym_fitness"],
  },
  {
    key: "gym_memberships",
    name: "Membership Plans & Billing",
    description: "Recurring plans, renewals, freezes, and membership invoices.",
    category: "industry_gym",
    mandatory: false,
    phase: 5,
    recommendedFor: ["gym_fitness"],
  },
  {
    key: "gym_trainers",
    name: "Trainers & Client Roster",
    description: "Assign certified trainers to members and track session utilization.",
    category: "industry_gym",
    mandatory: false,
    phase: 5,
    recommendedFor: ["gym_fitness"],
  },
  {
    key: "gym_workouts",
    name: "Workout Plans",
    description: "Structured routines, exercise blocks, and member progress tracking.",
    category: "industry_gym",
    mandatory: false,
    phase: 5,
    recommendedFor: ["gym_fitness"],
  },
  {
    key: "gym_attendance",
    name: "Member Attendance & Check-Ins",
    description: "Front-desk and QR branch check-ins for gym members.",
    category: "industry_gym",
    mandatory: false,
    phase: 5,
    recommendedFor: ["gym_fitness"],
  },
  {
    key: "healthcare_credentials",
    name: "Clinical Credentials & Licenses",
    description: "Track medical license renewals, compliance, and specialty rosters.",
    category: "industry_vertical",
    mandatory: false,
    phase: 5,
    recommendedFor: ["healthcare"],
  },
  {
    key: "education_terms",
    name: "Academic Terms & Faculty Load",
    description: "Semester calendars and faculty teaching-hour allocations.",
    category: "industry_vertical",
    mandatory: false,
    phase: 5,
    recommendedFor: ["education"],
  },
  {
    key: "retail_pos_shifts",
    name: "Store Coverage & Floor Shifts",
    description: "Peak-hour retail floor scheduling and store-level compliance.",
    category: "industry_vertical",
    mandatory: false,
    phase: 5,
    recommendedFor: ["retail"],
  },
] as const;

export function getIndustryDefinition(industry: IndustryType): IndustryDefinition {
  return (
    INDUSTRIES.find((item) => item.id === industry) ??
    INDUSTRIES[INDUSTRIES.length - 1]
  );
}

export function buildDefaultModulesForIndustry(
  industry: IndustryType,
  extraEnabledKeys: string[] = []
): { module_key: string; enabled: boolean }[] {
  const preset = new Set(getIndustryDefinition(industry).defaultModules);
  for (const key of extraEnabledKeys) {
    preset.add(key);
  }
  return MODULE_CATALOG.map((mod) => ({
    module_key: mod.key,
    enabled: mod.mandatory ? true : preset.has(mod.key),
  }));
}

export function isGymIndustry(industry: IndustryType): boolean {
  return industry === "gym_fitness";
}
