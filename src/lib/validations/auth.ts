import { z } from "zod";
import { INDUSTRIES } from "@/lib/rbac/modules";

const industryValues = INDUSTRIES.map((i) => i.id) as [string, ...string[]];

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid work email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export const registerOrganizationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name is too long."),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long.")
    .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
    .regex(/[0-9]/, "Password must include at least one number."),
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters.")
    .max(120, "Organization name is too long."),
  organizationSlug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Workspace URL slug must be at least 2 characters.")
    .max(64, "Workspace URL slug cannot exceed 64 characters.")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug may only contain lowercase letters, numbers, and hyphens."
    ),
  industry: z.enum(industryValues as [
    "gym_fitness",
    "it_software",
    "startup",
    "agency",
    "retail",
    "healthcare",
    "education",
    "other"
  ]),
  hqBranchName: z
    .string()
    .trim()
    .min(2, "Headquarters branch name must be at least 2 characters.")
    .max(100)
    .default("Headquarters"),
  hqBranchCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{2,24}$/, "Branch code must be 2-24 uppercase letters, numbers, _ or -.")
    .default("HQ"),
  hqCity: z.string().trim().max(80).optional(),
  hqCountry: z.string().trim().min(2).max(60).default("US"),
  timezone: z.string().trim().min(2).max(64).default("UTC"),
  currency: z.string().trim().length(3, "Currency must be a 3-letter ISO code.").default("USD"),
  enabledOptionalModules: z.array(z.string()).default([]),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
      .regex(/[0-9]/, "Password must include at least one number."),
    confirmPassword: z.string().min(8),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterOrganizationInput = z.infer<typeof registerOrganizationSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
