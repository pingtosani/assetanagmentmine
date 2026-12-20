import { z } from "zod";

export const ACCESS_ROLES = ["user", "region_admin", "super_admin"] as const;
export type AccessRole = (typeof ACCESS_ROLES)[number];

export const ROLE_LABELS: Record<AccessRole, string> = {
  user: "User",
  region_admin: "Region Admin",
  super_admin: "Super Admin",
};

export type AccessContext = {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  role: AccessRole;
  active: boolean;
  regions: string[];
};

export type AppUserEntry = {
  id: string;
  userId: string | null;
  email: string;
  fullName: string;
  role: AccessRole;
  active: boolean;
  regions: string[];
  createdAt: string;
};

export type AuthUserLike = {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

export function isSuperAdminUser(user: AuthUserLike | null | undefined) {
  if (!user) return false;
  if ((user.email ?? "").toLowerCase() === "admin@app.local") return true;
  const metaRole = (user.user_metadata ?? {})["role"];
  return typeof metaRole === "string" && metaRole === "super_admin";
}

export function mustSetPassword(user: AuthUserLike | null | undefined) {
  if (!user) return false;
  return (user.user_metadata ?? {})["must_change_password"] === true;
}

export const NO_ACCESS_MESSAGE =
  "No access yet. Ask a Super Admin to add your email and assign your regions.";

export function canManageAssets(role: AccessRole) {
  return role === "region_admin" || role === "super_admin";
}

export function canManageTickets(role: AccessRole) {
  return canManageAssets(role);
}

export function canManageUsers(role: AccessRole) {
  return role === "super_admin";
}

export function canAccessRegion(
  access: Pick<AccessContext, "role" | "regions">,
  region: string | null,
) {
  return access.role === "super_admin" || (region !== null && access.regions.includes(region));
}

export const saveAppUserSchema = z
  .object({
    id: z.string().uuid().optional(),
    fullName: z.string().trim().min(1, "Name is required.").max(120),
    email: z.string().trim().email("Enter a valid email address.").max(254),
    role: z.enum(ACCESS_ROLES),
    active: z.boolean(),
    regions: z.array(z.string().trim().min(1).max(200)).max(200),
  })
  .superRefine((value, context) => {
    if (value.role !== "super_admin" && value.regions.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["regions"],
        message: "Assign at least one region.",
      });
    }
  });
