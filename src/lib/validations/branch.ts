import { z } from "zod";

export const branchSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Branch name must be at least 2 characters.")
    .max(100, "Branch name cannot exceed 100 characters."),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9_-]{2,24}$/,
      "Code must be 2–24 characters using A–Z, 0–9, underscore, or hyphen."
    ),
  is_headquarters: z.boolean().default(false),
  email: z
    .string()
    .trim()
    .email("Enter a valid branch email.")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().max(32).optional().or(z.literal("")),
  address_line1: z.string().trim().max(150).optional().or(z.literal("")),
  address_line2: z.string().trim().max(150).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  state: z.string().trim().max(80).optional().or(z.literal("")),
  postal_code: z.string().trim().max(24).optional().or(z.literal("")),
  country: z.string().trim().min(2, "Country is required.").max(60).default("US"),
  timezone: z.string().trim().min(2, "Timezone is required.").max(64).default("UTC"),
  status: z.enum(["active", "inactive"]).default("active"),
});

export type BranchInput = z.infer<typeof branchSchema>;
