import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { NO_ACCESS_MESSAGE, type AccessContext, type AccessRole } from "./access.shared";

type Db = SupabaseClient<Database>;
type AppUserRow = Database["public"]["Tables"]["app_users"]["Row"];

type RegionFilterable = {
  in: (column: string, values: string[]) => unknown;
};

export function scopeByRegion<T extends RegionFilterable>(query: T, access: AccessContext): T {
  if (access.role === "super_admin") return query;
  const regions = access.regions.length > 0 ? access.regions : ["__no_assigned_region__"];
  return query.in("region_name", regions) as T;
}

export async function getAccess(supabase: Db, userId: string): Promise<AccessContext | null> {
  const { data, error } = await supabase
    .from("app_users")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error(error);
    throw new Error("Couldn't check your app access.");
  }
  if (!data) return null;
  const user = data as AppUserRow;
  if (!user.active) {
    return {
      id: user.id,
      userId,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      active: false,
      regions: [],
    };
  }
  const { data: regionRows, error: regionError } = await supabase
    .from("app_user_regions")
    .select("region_name")
    .eq("app_user_id", user.id)
    .order("region_name");
  if (regionError) {
    console.error(regionError);
    throw new Error("Couldn't load your assigned regions.");
  }
  return {
    id: user.id,
    userId,
    email: user.email,
    fullName: user.full_name,
    role: user.role as AccessRole,
    active: true,
    regions: (regionRows ?? []).map((row) => row.region_name),
  };
}

export async function requireAccess(supabase: Db, userId: string) {
  const access = await getAccess(supabase, userId);
  if (!access?.active) throw new Error(NO_ACCESS_MESSAGE);
  return access;
}

export async function requireSuperAdmin(supabase: Db, userId: string) {
  const access = await requireAccess(supabase, userId);
  if (access.role !== "super_admin") throw new Error("Super Admin access is required.");
  return access;
}
