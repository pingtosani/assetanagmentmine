import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { scopeByRegion } from "./access.server";
import { canAccessRegion, canManageAssets, type AccessContext } from "./access.shared";
import {
  ASSET_STATUSES,
  RETIRED_STATUS,
  STOCK_REGION,
  effectiveStatus,
  FILTER_COLUMNS,
  HIDDEN_FIELDS,
  SEARCH_COLUMNS,
  VISIBLE_COLUMNS,
  type AssetQuery,
  type AssetRow,
  type AssetScope,
  type CreateAssetInput,
  type UpdateAssetInput,
} from "./assets.shared";

const SORTABLE = new Set<string>(["id", ...VISIBLE_COLUMNS.map((c) => c.key)]);
const EDITABLE = new Set<string>(VISIBLE_COLUMNS.map((c) => c.key).filter((key) => key !== "id"));

function strip(row: Record<string, unknown>): AssetRow {
  const out: AssetRow = {};
  for (const [k, v] of Object.entries(row)) {
    if (HIDDEN_FIELDS.includes(k)) continue;
    out[k] = v == null ? null : typeof v === "number" ? v : String(v);
  }
  out["asset_status"] = effectiveStatus(row);
  return out;
}

type Filterable = {
  eq: (column: string, value: string) => unknown;
  or: (filters: string) => unknown;
};

/** Retired assets are E-Waste: the active scope leaves them out, the retired scope shows only them. */
export function scopeByLifecycle<T extends Filterable>(query: T, scope: AssetScope): T {
  return (
    scope === "retired"
      ? query.eq("asset_status", RETIRED_STATUS)
      : query.or(`asset_status.is.null,asset_status.neq.${RETIRED_STATUS}`)
  ) as T;
}

const NOT_MISSING = "or(physically_available.is.null,physically_available.neq.NO)";
const NOT_STOCK = `or(region_name.is.null,region_name.neq."${STOCK_REGION}")`;

/** Mirrors effectiveStatus as a database filter, so filtering matches the pill a row shows. */
function statusFilter(status: string): string | null {
  switch (status) {
    case "Not Physically Found":
      return `asset_status.eq."Not Physically Found",and(asset_status.is.null,physically_available.eq.NO)`;
    case "In Stock":
      return `asset_status.eq."In Stock",and(asset_status.is.null,${NOT_MISSING},region_name.eq."${STOCK_REGION}")`;
    case "In Use":
      return `asset_status.eq."In Use",and(asset_status.is.null,${NOT_MISSING},${NOT_STOCK})`;
    default:
      return null;
  }
}

function build(q: AssetQuery, count: boolean, access: AccessContext) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let b: any = (supabaseAdmin as any)
    .from("masterasset")
    .select("*", count ? { count: "exact" } : undefined);
  b = scopeByRegion(b, access);
  b = scopeByLifecycle(b, q.scope);
  const term = q.search
    .trim()
    .replace(/[,()*%\\]/g, " ")
    .trim();
  if (term) b = b.or(SEARCH_COLUMNS.map((c) => `${c}.ilike.%${term}%`).join(","));
  for (const col of FILTER_COLUMNS) {
    const v = q.filters[col];
    if (!v) continue;
    const derived = col === "asset_status" ? statusFilter(v) : null;
    b = derived ? b.or(derived) : b.eq(col, v);
  }
  const sortBy = SORTABLE.has(q.sortBy) ? q.sortBy : "id";
  b = b.order(sortBy, { ascending: q.sortDir === "asc", nullsFirst: false });
  if (sortBy !== "id") b = b.order("id", { ascending: true });
  return b;
}

export async function fetchAssetPage(q: AssetQuery, access: AccessContext) {
  const from = (q.page - 1) * q.pageSize;
  const { data, error, count } = await build(q, true, access).range(from, from + q.pageSize - 1);
  if (error) {
    console.error(error);
    return { rows: [] as AssetRow[], total: 0, error: "Couldn't load assets from the database." };
  }
  return {
    rows: (data ?? []).map(strip),
    total: (count ?? 0) as number,
    error: null as string | null,
  };
}

export async function fetchAllFiltered(q: AssetQuery, access: AccessContext) {
  const rows: AssetRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(q, false, access).range(from, from + 999);
    if (error) {
      console.error(error);
      return { rows: [] as AssetRow[], error: "Couldn't export assets." };
    }
    rows.push(...(data ?? []).map(strip));
    if (!data || data.length < 1000) break;
  }
  return { rows, error: null as string | null };
}

export async function fetchFilterOptions(access: AccessContext) {
  const sets: Record<string, Set<string>> = Object.fromEntries(
    FILTER_COLUMNS.map((c) => [c, new Set<string>()]),
  );
  for (let from = 0; ; from += 1000) {
    let query = supabaseAdmin.from("masterasset").select(FILTER_COLUMNS.join(","));
    query = scopeByRegion(query, access);
    const { data, error } = await query.order("id").range(from, from + 999);
    if (error) {
      console.error(error);
      return { options: {} as Record<string, string[]>, error: "Couldn't load filter options." };
    }
    for (const r of (data ?? []) as unknown as Record<string, string | null>[]) {
      for (const c of FILTER_COLUMNS) {
        const v = r[c];
        if (v && v.trim()) sets[c]?.add(v);
      }
    }
    if (!data || data.length < 1000) break;
  }
  const options: Record<string, string[]> = {};
  for (const c of FILTER_COLUMNS) options[c] = [...(sets[c] ?? [])].sort();
  options["asset_status"] = [
    ...new Set([...ASSET_STATUSES, ...(options["asset_status"] ?? [])]),
  ].filter((status) => status !== RETIRED_STATUS);
  return { options, error: null as string | null };
}

export async function updateAsset(input: UpdateAssetInput, access: AccessContext) {
  if (!canManageAssets(access.role))
    throw new Error("Only Region Admins and Super Admins can edit assets.");
  const changes: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(input.changes))
    if (EDITABLE.has(key)) changes[key] = value;
  if (Object.keys(changes).length === 0) throw new Error("No editable fields were supplied.");
  if ("region_name" in changes && !canAccessRegion(access, changes["region_name"] ?? null)) {
    throw new Error("You cannot move an asset outside your assigned regions.");
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabaseAdmin as any).from("masterasset").update(changes).eq("id", input.id);
  query = scopeByRegion(query, access);
  const { data, error } = await query.select("*").maybeSingle();
  if (error) {
    console.error(error);
    throw new Error("Couldn't save the asset changes.");
  }
  if (!data) throw new Error("The asset was not found in your assigned regions.");
  return strip(data as Record<string, unknown>);
}

export async function createAsset(input: CreateAssetInput, access: AccessContext) {
  if (!canManageAssets(access.role))
    throw new Error("Only Region Admins and Super Admins can add assets.");
  const values: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(input.values)) {
    const trimmed = value?.trim();
    if (EDITABLE.has(key) && trimmed) values[key] = trimmed;
  }
  if (!values["asset_category"]) throw new Error("Choose an asset type.");
  if (!values["region_name"]) throw new Error("Choose a branch so the asset has a region.");
  if (!canAccessRegion(access, values["region_name"]))
    throw new Error("You can only add assets in your assigned regions.");
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data: last, error: lastError } = await supabaseAdmin
      .from("masterasset")
      .select("id")
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastError) {
      console.error(lastError);
      break;
    }
    const id = (last?.id ?? 0) + 1;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabaseAdmin as any)
      .from("masterasset")
      .insert({ ...values, id })
      .select("*")
      .single();
    if (!error && data) return strip(data as Record<string, unknown>);
    // 23505: another asset took this id in the meantime, so take the next one.
    if (error?.code !== "23505") {
      console.error(error);
      break;
    }
  }
  throw new Error("Couldn't add the asset.");
}

export async function deleteAsset(id: number, access: AccessContext) {
  if (!canManageAssets(access.role))
    throw new Error("Only Region Admins and Super Admins can delete assets.");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = (supabaseAdmin as any).from("masterasset").delete().eq("id", id);
  query = scopeByRegion(query, access);
  const { data, error } = await query.select("id").maybeSingle();
  if (error) {
    console.error(error);
    throw new Error("Couldn't delete the asset.");
  }
  if (!data) throw new Error("The asset was not found in your assigned regions.");
  return { id };
}
