import { z } from "zod";

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  legal_name: z.string().trim().max(160).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().trim().max(32).optional().or(z.literal("")),
  website: z
    .string()
    .trim()
    .url("Must be a valid URL starting with https:// or http://")
    .optional()
    .or(z.literal("")),
  timezone: z.string().trim().min(2).max(64),
  currency: z.string().trim().length(3, "Currency must be a 3-letter ISO code."),
});

export const toggleModuleSchema = z.object({
  moduleKey: z.string().regex(/^[a-z0-9_]+$/),
  enabled: z.boolean(),
});

export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type ToggleModuleInput = z.infer<typeof toggleModuleSchema>;
