import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { canManageUsers, type AccessContext } from "./access.shared";
import {
  MASTER_CONFIG,
  masterValues,
  type MasterData,
  type MasterKind,
  type MasterRow,
  type SaveMasterInput,
} from "./masterdata.shared";

const ORDER: Record<MasterKind, string> = {
  branches: "branch_name",
  employees: "employee_name",
  asset_types: "name",
};

async function loadAll(kind: MasterKind, access: AccessContext): Promise<MasterRow[]> {
  const columns = ["id", ...MASTER_CONFIG[kind].fields.map((field) => field.key)];
  const all: MasterRow[] = [];
  for (let from = 0; ; from += 1000) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query: any = (supabaseAdmin as any).from(kind).select(columns.join(","));
    // Branches belong to a region, so people outside it don't get them as choices.
    if (kind === "branches" && access.role !== "super_admin") {
      query = query.in(
        "region_name",
        access.regions.length > 0 ? access.regions : ["__no_assigned_region__"],
      );
    }
    const { data, error } = await query
      .order(ORDER[kind])
      .order("id")
      .range(from, from + 999);
    if (error) {
      console.error(error);
      throw new Error("Couldn't load the master data lists.");
    }
    all.push(...((data ?? []) as MasterRow[]));
    if (!data || data.length < 1000) break;
  }
  return all;
}

export async function listMasterData(access: AccessContext): Promise<MasterData> {
  const [branches, employees, asset_types] = await Promise.all([
    loadAll("branches", access),
    loadAll("employees", access),
    loadAll("asset_types", access),
  ]);
  return { branches, employees, asset_types };
}

function requireMasterAdmin(access: AccessContext) {
  if (!canManageUsers(access.role)) throw new Error("Only Super Admins can change master data.");
}

export async function saveMasterItem(input: SaveMasterInput, access: AccessContext) {
  requireMasterAdmin(access);
  const cleaned = masterValues(input.kind, input.values);
  if ("error" in cleaned) throw new Error(cleaned.error);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const table = (supabaseAdmin as any).from(input.kind);
  const { data, error } = input.id
    ? await table.update(cleaned.values).eq("id", input.id).select("id").maybeSingle()
    : await table.insert(cleaned.values).select("id").maybeSingle();
  if (error) {
    console.error(error);
    throw new Error(
      error.code === "23505"
        ? `That ${MASTER_CONFIG[input.kind].singular} already exists.`
        : `Couldn't save the ${MASTER_CONFIG[input.kind].singular}.`,
    );
  }
  if (!data) throw new Error(`That ${MASTER_CONFIG[input.kind].singular} no longer exists.`);
  return { id: data.id as string };
}

export async function deleteMasterItem(kind: MasterKind, id: string, access: AccessContext) {
  requireMasterAdmin(access);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { error } = await (supabaseAdmin as any).from(kind).delete().eq("id", id);
  if (error) {
    console.error(error);
    throw new Error(`Couldn't delete the ${MASTER_CONFIG[kind].singular}.`);
  }
  return { id };
}
