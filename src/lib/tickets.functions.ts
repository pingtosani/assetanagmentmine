import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  createTicketSchema,
  lookupQuerySchema,
  ticketQuerySchema,
  updateTicketSchema,
} from "./tickets.shared";
import { canManageTickets } from "./access.shared";

export const searchTicketAssets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => z.object({ search: z.string().max(200) }).parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { searchAssets } = await import("./tickets.server");
    return searchAssets(data.search, await requireAccess(context.supabase, context.userId));
  });

export const searchTicketLookup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => lookupQuerySchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { searchLookup } = await import("./tickets.server");
    await requireAccess(context.supabase, context.userId);
    return searchLookup(data.kind, data.search);
  });

export const raiseTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => createTicketSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { createTicket } = await import("./tickets.server");
    return createTicket(
      context.supabase,
      context.userId,
      data,
      await requireAccess(context.supabase, context.userId),
    );
  });

export const getTickets = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => ticketQuerySchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { listTickets } = await import("./tickets.server");
    const access = await requireAccess(context.supabase, context.userId);
    const result = await listTickets(context.supabase, data);
    return { ...result, isAdmin: canManageTickets(access.role) };
  });

export const changeTicketStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((value) => updateTicketSchema.parse(value))
  .handler(async ({ data, context }) => {
    const { requireAccess } = await import("./access.server");
    const { updateTicketStatus } = await import("./tickets.server");
    await requireAccess(context.supabase, context.userId);
    return updateTicketStatus(context.supabase, data.id, data.status);
  });
