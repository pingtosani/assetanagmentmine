import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import { requireSuperAdmin } from "./access.server";
import type { AccessRole, AppUserEntry } from "./access.shared";
import type { z } from "zod";
import type { saveAppUserSchema } from "./access.shared";

type Db = SupabaseClient<Database>;
type SaveInput = z.infer<typeof saveAppUserSchema>;
type AppUserRow = Database["public"]["Tables"]["app_users"]["Row"];

export async function deleteAppUser(supabase: Db, userId: string, id: string) {
  const caller = await requireSuperAdmin(supabase, userId);
  const { data: target, error } = await supabaseAdmin
    .from("app_users")
    .select("id,user_id,role,active")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Couldn't load the selected account.");
  if (!target) throw new Error("This person has already been removed. Refresh the Users page.");
  if (target.id === caller.id || target.user_id === userId)
    throw new Error("You cannot delete your own account.");
  if (target.active && target.role === "super_admin") {
    const { count, error: countError } = await supabaseAdmin
      .from("app_users")
      .select("id", { count: "exact", head: true })
      .eq("role", "super_admin")
      .eq("active", true)
      .neq("id", target.id);
    if (countError) throw new Error("Couldn't check the remaining Super Admins.");
    if ((count ?? 0) === 0) throw new Error("Keep at least one active Super Admin.");
  }
  if (target.user_id) {
    const { error: authError } = await supabaseAdmin.auth.admin.deleteUser(target.user_id);
    // A retry may follow a successful Auth deletion but a failed access-row deletion.
    if (authError && authError.code !== "user_not_found")
      throw new Error(
        "Couldn't delete the sign-in account. No app access was removed; please try again.",
      );
  }
  // Region assignments cascade from app_users; historical tickets remain intact.
  const { error: deleteError } = await supabaseAdmin.from("app_users").delete().eq("id", id);
  if (deleteError)
    throw new Error(
      "The sign-in account was removed, but app access cleanup failed. Try Delete Account again.",
    );
  return { ok: true };
}

function mapUser(row: AppUserRow, regions: string[]): AppUserEntry {
  return {
    id: row.id,
    userId: row.user_id,
    email: row.email,
    fullName: row.full_name,
    role: row.role as AccessRole,
    active: row.active,
    regions,
    createdAt: row.created_at,
  };
}

async function allRegions() {
  const names = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin
      .from("masterasset")
      .select("region_name")
      .order("id")
      .range(from, from + 999);
    if (error) {
      console.error(error);
      throw new Error("Couldn't load the region list.");
    }
    for (const row of data ?? []) if (row.region_name?.trim()) names.add(row.region_name.trim());
    if (!data || data.length < 1000) break;
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

export async function listAppUsers(supabase: Db, userId: string) {
  await requireSuperAdmin(supabase, userId);
  const users: AppUserRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabaseAdmin
      .from("app_users")
      .select("*")
      .order("created_at")
      .range(from, from + 999);
    if (error) {
      console.error(error);
      throw new Error("Couldn't load app users.");
    }
    users.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const ids = users.map((user) => user.id);
  const { data: regionRows, error: regionError } = ids.length
    ? await supabaseAdmin
        .from("app_user_regions")
        .select("app_user_id,region_name")
        .in("app_user_id", ids)
        .order("region_name")
    : { data: [], error: null };
  if (regionError) {
    console.error(regionError);
    throw new Error("Couldn't load assigned regions.");
  }
  const availableRegions = await allRegions();
  return {
    currentUserId: userId,
    availableRegions,
    users: users.map((user) =>
      mapUser(
        user,
        (regionRows ?? [])
          .filter((row) => row.app_user_id === user.id)
          .map((row) => row.region_name),
      ),
    ),
  };
}

export async function saveAppUser(supabase: Db, userId: string, input: SaveInput) {
  await requireSuperAdmin(supabase, userId);
  const email = input.email.toLowerCase();
  const regions = [...new Set(input.regions)].sort((a, b) => a.localeCompare(b));
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .ilike("email", email)
    .maybeSingle();
  if (profileError) {
    console.error(profileError);
    throw new Error("Couldn't check whether this email has a sign-in account.");
  }

  let existing: AppUserRow | null = null;
  if (input.id) {
    const { data, error } = await supabaseAdmin
      .from("app_users")
      .select("*")
      .eq("id", input.id)
      .maybeSingle();
    if (error || !data) throw new Error("The selected app user could not be found.");
    existing = data;
  } else {
    const { data, error } = await supabaseAdmin
      .from("app_users")
      .select("*")
      .ilike("email", email)
      .maybeSingle();
    if (error) {
      console.error(error);
      throw new Error("Couldn't check whether this person already exists.");
    }
    existing = data;
  }
  if (
    existing &&
    existing.role === "super_admin" &&
    existing.active &&
    (input.role !== "super_admin" || !input.active)
  ) {
    const { count, error: countError } = await supabaseAdmin
      .from("app_users")
      .select("id", { count: "exact", head: true })
      .eq("role", "super_admin")
      .eq("active", true)
      .neq("id", existing.id);
    if (countError || (count ?? 0) === 0) throw new Error("Keep at least one active Super Admin.");
  }

  const values = {
    email,
    full_name: input.fullName,
    role: input.role,
    active: input.active,
    user_id:
      profile?.id ?? (existing && existing.email.toLowerCase() === email ? existing.user_id : null),
  };
  const result = existing
    ? await supabaseAdmin.from("app_users").update(values).eq("id", existing.id).select().single()
    : await supabaseAdmin.from("app_users").insert(values).select().single();
  if (result.error || !result.data) {
    console.error(result.error);
    throw new Error("Couldn't save this person. The email may already be added.");
  }
  const saved = result.data;
  const { error: deleteError } = await supabaseAdmin
    .from("app_user_regions")
    .delete()
    .eq("app_user_id", saved.id);
  if (deleteError) throw new Error("Couldn't update this person's regions.");
  if (regions.length > 0) {
    const { error: regionError } = await supabaseAdmin
      .from("app_user_regions")
      .insert(regions.map((region_name) => ({ app_user_id: saved.id, region_name })));
    if (regionError) throw new Error("Couldn't update this person's regions.");
  }
  if (saved.user_id)
    await supabaseAdmin
      .from("profiles")
      .update({ full_name: input.fullName, email })
      .eq("id", saved.user_id);
  return mapUser(saved, regions);
}

export async function setAppUserRegions(
  supabase: Db,
  userId: string,
  email: string,
  regionNames: string[],
) {
  await requireSuperAdmin(supabase, userId);
  const { data: row, error: rowError } = await supabaseAdmin
    .from("app_users")
    .select("id")
    .ilike("email", email)
    .maybeSingle();
  if (rowError || !row) throw new Error("Couldn't find that app user.");
  const regions = [...new Set(regionNames)].sort((a, b) => a.localeCompare(b));
  const { error: deleteError } = await supabaseAdmin
    .from("app_user_regions")
    .delete()
    .eq("app_user_id", row.id);
  if (deleteError) throw new Error("Couldn't update this person's regions.");
  if (regions.length > 0) {
    const { error: regionError } = await supabaseAdmin
      .from("app_user_regions")
      .insert(regions.map((region_name) => ({ app_user_id: row.id, region_name })));
    if (regionError) throw new Error("Couldn't update this person's regions.");
  }
  return regions;
}
