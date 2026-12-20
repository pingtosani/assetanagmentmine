import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { scopeByRegion } from "./access.server";
import type { AccessContext } from "./access.shared";
import { effectiveStatus, isRetired } from "./assets.shared";

export type CountRow = { name: string; count: number; notFound?: number };
export type AssetAnalytics = {
  /** Active assets only: Retired (E-Waste) assets are counted in `retired`. */
  total: number;
  inUse: number;
  inStock: number;
  notFound: number;
  retired: number;
  olderThanSixYears: number;
  branches: number;
  categories: CountRow[];
  purchaseYears: CountRow[];
  regions: CountRow[];
  roit: CountRow[];
  statuses: CountRow[];
};
export type BranchSummaryRow = {
  branch_id: string;
  branch_name: string;
  region_name: string;
  active_assets: number;
  in_use: number;
  in_stock: number;
  not_physically_found: number;
  e_waste: number;
};

type AnalyticsAsset = {
  asset_category: string | null;
  purchase_date: string | null;
  region_name: string | null;
  roit_name: string | null;
  asset_status: string | null;
  physically_available: string | null;
  branch_id: string | null;
  branch_name: string | null;
};

function increment(map: Map<string, number>, value: string | null, fallback = "Not recorded") {
  const key = value?.trim() || fallback;
  map.set(key, (map.get(key) ?? 0) + 1);
}

function rows(map: Map<string, number>): CountRow[] {
  return [...map]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

async function loadAssets(access: AccessContext): Promise<AnalyticsAsset[]> {
  const all: AnalyticsAsset[] = [];
  for (let from = 0; ; from += 1000) {
    let query = supabaseAdmin
      .from("masterasset")
      .select(
        "asset_category,purchase_date,region_name,roit_name,asset_status,physically_available,branch_id,branch_name",
      );
    query = scopeByRegion(query, access);
    const { data, error } = await query.order("id").range(from, from + 999);
    if (error) {
      console.error(error);
      throw new Error("Couldn't calculate asset analytics.");
    }
    all.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return all;
}

export async function fetchAssetAnalytics(access: AccessContext): Promise<AssetAnalytics> {
  const categories = new Map<string, number>();
  const years = new Map<string, number>();
  const regions = new Map<string, number>();
  const regionNotFound = new Map<string, number>();
  const roit = new Map<string, number>();
  const statuses = new Map<string, number>();
  const branches = new Set<string>();
  let total = 0;
  let retired = 0;
  let olderThanSixYears = 0;
  const cutoff = new Date();
  cutoff.setFullYear(cutoff.getFullYear() - 6);

  for (const asset of await loadAssets(access)) {
    if (isRetired(asset)) {
      retired += 1;
      continue;
    }
    total += 1;
    const status = effectiveStatus(asset);
    increment(statuses, status);
    increment(categories, asset.asset_category);
    increment(regions, asset.region_name);
    increment(roit, asset.roit_name);
    if (asset.branch_id?.trim()) branches.add(asset.branch_id.trim());
    if (status === "Not Physically Found") {
      const region = asset.region_name?.trim() || "Not recorded";
      regionNotFound.set(region, (regionNotFound.get(region) ?? 0) + 1);
    }
    if (asset.purchase_date) {
      const date = new Date(asset.purchase_date);
      if (!Number.isNaN(date.getTime())) {
        increment(years, String(date.getUTCFullYear()), "Unknown");
        if (date < cutoff) olderThanSixYears += 1;
      }
    }
  }

  return {
    total,
    inUse: statuses.get("In Use") ?? 0,
    inStock: statuses.get("In Stock") ?? 0,
    notFound: statuses.get("Not Physically Found") ?? 0,
    retired,
    olderThanSixYears,
    branches: branches.size,
    categories: rows(categories),
    purchaseYears: rows(years).sort((a, b) => a.name.localeCompare(b.name)),
    regions: rows(regions).map((row) => ({ ...row, notFound: regionNotFound.get(row.name) ?? 0 })),
    roit: rows(roit),
    statuses: rows(statuses),
  };
}

export async function fetchBranchSummary(access: AccessContext): Promise<BranchSummaryRow[]> {
  const byBranch = new Map<string, BranchSummaryRow>();
  for (const asset of await loadAssets(access)) {
    const branchId = asset.branch_id?.trim() || "Not recorded";
    let row = byBranch.get(branchId);
    if (!row) {
      row = {
        branch_id: branchId,
        branch_name: asset.branch_name?.trim() || "",
        region_name: asset.region_name?.trim() || "",
        active_assets: 0,
        in_use: 0,
        in_stock: 0,
        not_physically_found: 0,
        e_waste: 0,
      };
      byBranch.set(branchId, row);
    }
    if (isRetired(asset)) {
      row.e_waste += 1;
      continue;
    }
    row.active_assets += 1;
    const status = effectiveStatus(asset);
    if (status === "In Use") row.in_use += 1;
    else if (status === "In Stock") row.in_stock += 1;
    else if (status === "Not Physically Found") row.not_physically_found += 1;
  }
  return [...byBranch.values()].sort(
    (a, b) => a.region_name.localeCompare(b.region_name) || a.branch_id.localeCompare(b.branch_id),
  );
}
