import { z } from "zod";
import { requiredKeys } from "./ticket-formats";

export const TICKET_TYPES = [
  "User Transfer",
  "Location Transfer",
  "Asset Deletion",
  "Serial Number Update",
] as const;
export const TICKET_STATUSES = ["Open", "Approved", "Rejected", "Cancelled"] as const;

const details = z.record(z.string(), z.string().max(500)).default({});
export const createTicketSchema = z
  .object({
    assetId: z.number().int().positive(),
    ticketType: z.enum(TICKET_TYPES),
    details,
  })
  .superRefine((value, context) => {
    for (const field of requiredKeys(value.ticketType)) {
      if (!value.details[field]?.trim()) {
        context.addIssue({
          code: "custom",
          path: ["details", field],
          message: "This field is required.",
        });
      }
    }
  });

export const ticketQuerySchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  ticketType: z.enum(TICKET_TYPES).optional(),
});

export const updateTicketSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(TICKET_STATUSES),
});

export const reportRangeSchema = z.object({
  from: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type TicketType = (typeof TICKET_TYPES)[number];
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketDetails = Record<string, string>;
export type TicketRow = {
  id: string;
  ticketNumber: number;
  ticketType: TicketType;
  status: TicketStatus;
  requesterId: string;
  assetId: number;
  farCode: string;
  assetDescription: string | null;
  regionName: string | null;
  details: TicketDetails;
  createdAt: string;
  updatedAt: string;
};
export type AssetChoice = {
  id: number;
  farCode: string;
  description: string | null;
  serialNumber: string | null;
  employeeName: string | null;
  employeeId: string | null;
  branchName: string | null;
  branchId: string | null;
  regionName: string | null;
  farLocation: string | null;
  tlName: string | null;
};

export const LOOKUP_KINDS = ["branches", "employees"] as const;
export type LookupKind = (typeof LOOKUP_KINDS)[number];
export const lookupQuerySchema = z.object({
  kind: z.enum(LOOKUP_KINDS),
  search: z.string().trim().min(1).max(100),
});
export type LookupChoice = { code: string; name: string; detail: string | null };

type LookupRow = { code?: string | null; name?: string | null; detail?: string | null };

/** Merge rows from several sources: one entry per code, best matches first. */
export function rankLookupChoices(rows: LookupRow[], term: string, limit = 15): LookupChoice[] {
  const wanted = term.trim().toLowerCase();
  const byCode = new Map<string, LookupChoice>();
  for (const row of rows) {
    const code = (row.code ?? "").trim();
    const name = (row.name ?? "").trim();
    if (!code || !name) continue;
    const key = code.toLowerCase();
    const detail = (row.detail ?? "").trim() || null;
    const existing = byCode.get(key);
    if (!existing) byCode.set(key, { code, name, detail });
    else if (!existing.detail && detail) existing.detail = detail;
  }
  const score = (c: LookupChoice) => {
    const code = c.code.toLowerCase();
    const name = c.name.toLowerCase();
    if (code === wanted || name === wanted) return 0;
    if (name.startsWith(wanted)) return 1;
    if (code.startsWith(wanted)) return 2;
    return 3;
  };
  return [...byCode.values()]
    .sort((a, b) => score(a) - score(b) || a.name.localeCompare(b.name))
    .slice(0, limit);
}
