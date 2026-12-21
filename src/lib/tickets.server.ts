import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database } from "@/integrations/supabase/types";
import { scopeByRegion } from "./access.server";
import type { AccessContext } from "./access.shared";
import { rankLookupChoices } from "./tickets.shared";
import type {
  AssetChoice,
  LookupChoice,
  LookupKind,
  TicketRow,
  TicketStatus,
  TicketType,
} from "./tickets.shared";
import type { z } from "zod";
import type { createTicketSchema, reportRangeSchema, ticketQuerySchema } from "./tickets.shared";

type Db = SupabaseClient<Database>;
type CreateInput = z.infer<typeof createTicketSchema>;
type QueryInput = z.infer<typeof ticketQuerySchema>;
type RangeInput = z.infer<typeof reportRangeSchema>;
type TicketDbRow = Database["public"]["Tables"]["tickets"]["Row"];

function cleanTerm(value: string) {
  return value
    .trim()
    .replace(/[,()*%\\]/g, " ")
    .trim();
}

function mapTicket(row: TicketDbRow): TicketRow {
  const details =
    row.details && typeof row.details === "object" && !Array.isArray(row.details)
      ? row.details
      : {};
  return {
    id: row.id,
    ticketNumber: row.ticket_number,
    ticketType: row.ticket_type as TicketType,
    status: row.status as TicketStatus,
    requesterId: row.requester_id,
    assetId: row.asset_id,
    farCode: row.far_code,
    assetDescription: row.asset_description,
    regionName: row.region_name,
    details: details as Record<string, string>,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function searchAssets(term: string, access: AccessContext): Promise<AssetChoice[]> {
  const search = cleanTerm(term);
  if (!search) return [];
  let query = supabaseAdmin
    .from("masterasset")
    .select(
      "id,far_code,description,serial_number,employee_name,employee_id,branch_name,branch_id,region_name,far_location,tl_name",
    );
  query = scopeByRegion(query, access);
  const { data, error } = await query
    .or(
      [
        "far_code",
        "serial_number",
        "description",
        "employee_name",
        "employee_id",
        "host_name",
        "branch_name",
      ]
        .map((column) => `${column}.ilike.%${search}%`)
        .join(","),
    )
    .order("id")
    .limit(12);
  if (error) {
    console.error(error);
    throw new Error("Couldn't search assets.");
  }
  return (data ?? []).flatMap((asset) =>
    asset.id == null
      ? []
      : [
          {
            id: asset.id,
            farCode: asset.far_code ?? `Asset ${asset.id}`,
            description: asset.description,
            serialNumber: asset.serial_number,
            employeeName: asset.employee_name,
            employeeId: asset.employee_id,
            branchName: asset.branch_name,
            branchId: asset.branch_id,
            regionName: asset.region_name,
            farLocation: asset.far_location,
            tlName: asset.tl_name,
          },
        ],
  );
}

/** Branches (name + code) or people (name + ID) matching what is being typed. */
export async function searchLookup(kind: LookupKind, term: string): Promise<LookupChoice[]> {
  const search = cleanTerm(term);
  if (!search) return [];
  const like = (...columns: string[]) =>
    columns.map((column) => `${column}.ilike.%${search}%`).join(",");
  if (kind === "branches") {
    const filter = like("branch_id", "branch_name");
    const [master, assets] = await Promise.all([
      supabaseAdmin
        .from("branches")
        .select("branch_id,branch_name,region_name")
        .or(filter)
        .order("branch_name")
        .limit(30),
      supabaseAdmin
        .from("masterasset")
        .select("branch_id,branch_name,region_name")
        .or(filter)
        .limit(100),
    ]);
    if (master.error && assets.error) throw new Error("Couldn't search branches.");
    return rankLookupChoices(
      [...(master.data ?? []), ...(assets.data ?? [])].map((r) => ({
        code: r.branch_id,
        name: r.branch_name,
        detail: r.region_name,
      })),
      search,
    );
  }
  const filter = like("employee_id", "employee_name");
  const [master, assets] = await Promise.all([
    supabaseAdmin
      .from("employees")
      .select("employee_id,employee_name,department")
      .or(filter)
      .order("employee_name")
      .limit(30),
    supabaseAdmin
      .from("masterasset")
      .select("employee_id,employee_name,department")
      .or(filter)
      .limit(100),
  ]);
  if (master.error && assets.error) throw new Error("Couldn't search people.");
  return rankLookupChoices(
    [...(master.data ?? []), ...(assets.data ?? [])].map((r) => ({
      code: r.employee_id,
      name: r.employee_name,
      detail: r.department,
    })),
    search,
  );
}

export async function createTicket(
  supabase: Db,
  userId: string,
  input: CreateInput,
  access: AccessContext,
) {
  let query = supabaseAdmin
    .from("masterasset")
    .select("id,far_code,description,region_name")
    .eq("id", input.assetId);
  query = scopeByRegion(query, access);
  const { data: asset, error: assetError } = await query.maybeSingle();
  if (assetError || !asset || asset.id == null)
    throw new Error("The selected asset could not be found in your regions.");
  const { data, error } = await supabase
    .from("tickets")
    .insert({
      requester_id: userId,
      asset_id: asset.id,
      far_code: asset.far_code ?? `Asset ${asset.id}`,
      asset_description: asset.description,
      region_name: asset.region_name,
      ticket_type: input.ticketType,
      details: input.details,
    })
    .select()
    .single();
  if (error) {
    console.error(error);
    throw new Error("Couldn't raise the ticket.");
  }
  return mapTicket(data);
}

export async function listTickets(supabase: Db, query: QueryInput) {
  let builder = supabase
    .from("tickets")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(0, 199);
  if (query.status) builder = builder.eq("status", query.status);
  if (query.ticketType) builder = builder.eq("ticket_type", query.ticketType);
  const { data, error, count } = await builder;
  if (error) {
    console.error(error);
    throw new Error("Couldn't load tickets.");
  }
  return { rows: (data ?? []).map(mapTicket), total: count ?? 0 };
}

export async function updateTicketStatus(supabase: Db, id: string, status: TicketStatus) {
  const { data, error } = await supabase
    .from("tickets")
    .update({ status })
    .eq("id", id)
    .select()
    .single();
  if (error) {
    console.error(error);
    throw new Error(
      "Couldn't update the ticket. You may not have permission for this status change.",
    );
  }
  return mapTicket(data);
}

export async function listAllTickets(supabase: Db, range: RangeInput) {
  const rows: TicketRow[] = [];
  for (let from = 0; ; from += 1000) {
    let builder = supabase
      .from("tickets")
      .select("*")
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    if (range.from) builder = builder.gte("created_at", `${range.from}T00:00:00.000Z`);
    if (range.to) {
      const end = new Date(`${range.to}T00:00:00.000Z`);
      end.setUTCDate(end.getUTCDate() + 1);
      builder = builder.lt("created_at", end.toISOString());
    }
    const { data, error } = await builder;
    if (error) {
      console.error(error);
      throw new Error("Couldn't load ticket reports.");
    }
    rows.push(...(data ?? []).map(mapTicket));
    if (!data || data.length < 1000) break;
  }
  return rows;
}
