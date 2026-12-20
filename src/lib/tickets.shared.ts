import { z } from "zod";

export const TICKET_TYPES = ["User Transfer", "Location Transfer", "Asset Deletion", "Serial Number Update"] as const;
export const TICKET_STATUSES = ["Open", "Approved", "Rejected", "Cancelled"] as const;

const details = z.record(z.string(), z.string().max(500)).default({});
const required: Record<(typeof TICKET_TYPES)[number], string[]> = {
  "User Transfer": ["userFromName", "userFromCode", "userToName", "userToCode"],
  "Location Transfer": ["locationFromName", "locationFromCode", "locationToName", "locationToCode"],
  "Asset Deletion": ["reason"],
  "Serial Number Update": ["newSerialNumber"],
};

export const createTicketSchema = z
  .object({
    assetId: z.number().int().positive(),
    ticketType: z.enum(TICKET_TYPES),
    details,
  })
  .superRefine((value, context) => {
    for (const field of required[value.ticketType]) {
      if (!value.details[field]?.trim()) {
        context.addIssue({ code: "custom", path: ["details", field], message: "This field is required." });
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
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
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
};
