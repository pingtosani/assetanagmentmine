import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { reportRangeSchema, TICKET_STATUSES, TICKET_TYPES } from "./tickets.shared";
import type { AccessContext } from "./access.shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

async function buildReport(
  supabase: SupabaseClient<Database>,
  access: AccessContext,
  range: { from?: string | undefined; to?: string | undefined },
) {
  const { fetchAssetAnalytics } = await import("./asset-analytics.server");
  const { listAllTickets } = await import("./tickets.server");
  const [assets, tickets] = await Promise.all([
    fetchAssetAnalytics(access),
    listAllTickets(supabase, range),
  ]);
  const byType = TICKET_TYPES.map((type) => {
    const matching = tickets.filter((ticket) => ticket.ticketType === type);
    return {
      type,
      ...Object.fromEntries(
        TICKET_STATUSES.map((status) => [
          status,
          matching.filter((ticket) => ticket.status === status).length,
        ]),
      ),
      total: matching.length,
    };
  });
  const months = new Map<string, number>();
  const regions = new Map<string, number>();
  for (const ticket of tickets) {
    const month = ticket.createdAt.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + 1);
    const region = ticket.regionName?.trim() || "Not recorded";
    regions.set(region, (regions.get(region) ?? 0) + 1);
  }
  return {
    tickets,
    byType,
    months: [...months]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    regions: [...regions]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count),
    assets,
  };
}

export const getReports = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => reportRangeSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    return buildReport(
      context.supabase,
      await requireAccess(context.supabase, context.userId),
      data,
    );
  });

export const exportTicketReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => reportRangeSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { listAllTickets } = await import("./tickets.server");
    await requireAccess(context.supabase, context.userId);
    const tickets = await listAllTickets(context.supabase, data);
    return tickets.map((ticket) => ({
      ticket_number: ticket.ticketNumber,
      ticket_type: ticket.ticketType,
      status: ticket.status,
      far_code: ticket.farCode,
      asset_description: ticket.assetDescription,
      region_name: ticket.regionName,
      created_at: ticket.createdAt,
      updated_at: ticket.updatedAt,
      details: JSON.stringify(ticket.details),
    }));
  });

export const exportAssetRegionReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireAccess } = await import("./access.server");
    const { fetchAssetAnalytics } = await import("./asset-analytics.server");
    const analytics = await fetchAssetAnalytics(
      await requireAccess(context.supabase, context.userId),
    );
    return analytics.regions.map((region) => ({
      region: region.name,
      assets: region.count,
      not_found: region.notFound ?? 0,
    }));
  });
