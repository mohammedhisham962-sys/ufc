import { z } from "zod";

export const customRoleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Role name must be at least 2 characters.")
    .max(64, "Role name cannot exceed 64 characters."),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{2,48}$/, "Slug must be 2–48 lowercase letters, numbers, or underscores."),
  description: z.string().trim().max(240).optional().or(z.literal("")),
  scope: z.enum(["organization", "branch"]).default("branch"),
  permissionKeys: z
    .array(z.string().regex(/^[a-z0-9_]+:[a-z0-9_]+$/))
    .min(1, "Select at least one permission for this role."),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  fullName: z.string().trim().min(2, "Full name is required.").max(100),
  roleId: z.string().uuid("Select a valid role."),
  allBranches: z.boolean().default(false),
  primaryBranchId: z.string().uuid().nullable().optional(),
  branchIds: z.array(z.string().uuid()).default([]),
});

export const updateMemberAccessSchema = z.object({
  memberId: z.string().uuid(),
  roleId: z.string().uuid(),
  status: z.enum(["invited", "active", "suspended"]),
  allBranches: z.boolean(),
  primaryBranchId: z.string().uuid().nullable().optional(),
  branchIds: z.array(z.string().uuid()).default([]),
});

export type CustomRoleInput = z.infer<typeof customRoleSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type UpdateMemberAccessInput = z.infer<typeof updateMemberAccessSchema>;
