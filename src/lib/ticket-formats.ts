import type { AssetChoice, TicketType } from "./tickets.shared";

/**
 * The form for each ticket type mirrors one sheet of the
 * "Asset Location / User Transfer / Serial number Update / Deletion" Excel format.
 * `label` is the column heading used in that Excel sheet.
 */
export type FillContext = { asset: AssetChoice; staffName: string };

export type TicketField = {
  key: string;
  label: string;
  required?: boolean;
  /** Filled from the asset and not editable. */
  readOnly?: boolean;
  kind?: "text" | "date" | "textarea";
  /** Suggested values (the person can still type something else). */
  suggestions?: string[];
  /** Pre-filled when the asset is chosen. */
  fill?: (ctx: FillContext) => string;
  /** Search-as-you-type on a name/code pair; picking a result fills both fields. */
  lookup?: { kind: "branches" | "employees"; nameKey: string; codeKey: string };
  /** When this field gets exactly this value, also set the other fields. */
  effects?: Record<string, Record<string, string>>;
  /** Already shown in the ticket's own columns, so left out of the list's details. */
  hideInList?: boolean;
  /** Fields in the "disposal" group are shown in a collapsible section. */
  group?: "disposal";
};

const clean = (value: string | null | undefined) => (value ?? "").trim();

/** "COM0003518" -> "COM", "LPT0004036" -> "LPT". */
export function codePrefix(code: string | null | undefined) {
  return (clean(code).match(/^[A-Za-z]+/)?.[0] ?? "").toUpperCase();
}

const head: TicketField[] = [
  { key: "staffName", label: "Staff Name", required: true, fill: (c) => c.staffName },
  { key: "oldAssetCode", label: "Old Asset Code" },
  {
    key: "assetCode",
    label: "Asset Code",
    readOnly: true,
    hideInList: true,
    fill: (c) => clean(c.asset.farCode),
  },
  {
    key: "description",
    label: "Description",
    hideInList: true,
    fill: (c) => clean(c.asset.description),
  },
  {
    key: "lookupCode",
    label: "Lookup Code",
    hideInList: true,
    fill: (c) => codePrefix(c.asset.farCode),
  },
  {
    key: "shortHeading",
    label: "Short Heading",
    hideInList: true,
    fill: (c) => codePrefix(c.asset.farCode),
  },
];

const RETIRE_OR_STOCK = { userToName: "NA", userToCode: "NA" };

export const TICKET_FORMATS: Record<TicketType, TicketField[]> = {
  "Location Transfer": [
    ...head,
    {
      key: "locationFromName",
      label: "Location From Name",
      required: true,
      lookup: { kind: "branches", nameKey: "locationFromName", codeKey: "locationFromCode" },
      fill: (c) => clean(c.asset.branchName),
    },
    {
      key: "locationFromCode",
      label: "Location From Code (D-1)",
      required: true,
      lookup: { kind: "branches", nameKey: "locationFromName", codeKey: "locationFromCode" },
      fill: (c) => clean(c.asset.branchId),
    },
    {
      key: "locationToName",
      label: "To Location Name (New)",
      required: true,
      lookup: { kind: "branches", nameKey: "locationToName", codeKey: "locationToCode" },
    },
    {
      key: "locationToCode",
      label: "To Location Code (New)",
      required: true,
      lookup: { kind: "branches", nameKey: "locationToName", codeKey: "locationToCode" },
    },
    {
      key: "assetNoteCode",
      label: "Asset Note Code",
      suggestions: ["Asset Transfer"],
      fill: () => "Asset Transfer",
    },
  ],
  "User Transfer": [
    ...head,
    {
      key: "userFromName",
      label: "User From Name",
      required: true,
      lookup: { kind: "employees", nameKey: "userFromName", codeKey: "userFromCode" },
      fill: (c) => clean(c.asset.employeeName) || "NA",
    },
    {
      key: "userFromCode",
      label: "User From Code (D-1)",
      required: true,
      lookup: { kind: "employees", nameKey: "userFromName", codeKey: "userFromCode" },
      fill: (c) => clean(c.asset.employeeId) || "NA",
    },
    {
      key: "userToName",
      label: "To User Name",
      required: true,
      lookup: { kind: "employees", nameKey: "userToName", codeKey: "userToCode" },
    },
    {
      key: "userToCode",
      label: "To User Code (New)",
      required: true,
      lookup: { kind: "employees", nameKey: "userToName", codeKey: "userToCode" },
    },
    { key: "serialNumber", label: "Serial Number", fill: (c) => clean(c.asset.serialNumber) },
    {
      key: "assetNoteCode",
      label: "Asset Note Code",
      suggestions: [
        "User Transfer",
        "Move to retired",
        "Moved to stock",
        "Asset need to map to concern user in FAR.",
      ],
      fill: () => "User Transfer",
      effects: { "Move to retired": RETIRE_OR_STOCK, "Moved to stock": RETIRE_OR_STOCK },
    },
  ],
  "Serial Number Update": [
    ...head,
    {
      key: "serialNumberAsPerFar",
      label: "SL Number AS PER FAR",
      fill: (c) => clean(c.asset.serialNumber),
    },
    { key: "newSerialNumber", label: "SL Number AS PER ASSET", required: true },
    { key: "remarks", label: "Remarks", kind: "textarea" },
  ],
  "Asset Deletion": [
    ...head,
    {
      key: "branchName",
      label: "Branch Name",
      fill: (c) => clean(c.asset.branchName),
      lookup: { kind: "branches", nameKey: "branchName", codeKey: "branchId" },
    },
    {
      key: "branchId",
      label: "Branch ID",
      fill: (c) => clean(c.asset.branchId),
      lookup: { kind: "branches", nameKey: "branchName", codeKey: "branchId" },
    },
    { key: "assetStatus", label: "Asset Status" },
    { key: "tl", label: "TL", fill: (c) => clean(c.asset.tlName) },
    { key: "decommissionDate", label: "Decommission Date", kind: "date" },
    { key: "reason", label: "Remarks", required: true, kind: "textarea" },
    { key: "disposalDate", label: "Disposal Date", kind: "date", group: "disposal" },
    { key: "disposalPrice", label: "Disposal Price", group: "disposal" },
    { key: "baseValue", label: "Base value", group: "disposal" },
    { key: "baseValueRoundoff", label: "Base value with roundoff", group: "disposal" },
    { key: "totalTax", label: "Total tax", group: "disposal" },
    { key: "cgst", label: "cgst", group: "disposal" },
    { key: "sgst", label: "sgst", group: "disposal" },
    { key: "depositAmount", label: "Deposit amount", group: "disposal" },
    { key: "disposalReference", label: "Disposal Reference", group: "disposal" },
    { key: "disposalPriceCurrency", label: "Disposal Price Currency", group: "disposal" },
    { key: "disposalCustomerCode", label: "Disposal Customer Code", group: "disposal" },
    { key: "vendorCode", label: "Vendor code", group: "disposal" },
    { key: "vendorName", label: "Vendor Name", group: "disposal" },
    {
      key: "disposalMode",
      label: "Bank deposit 2750/Buyback/Writeoff / Lost /Theft",
      suggestions: ["Bank deposit 2750", "Buyback", "Writeoff", "Lost", "Theft"],
      group: "disposal",
    },
    { key: "iom", label: "IOM", group: "disposal" },
  ],
};

export const ticketFields = (type: TicketType) => TICKET_FORMATS[type];

export const requiredKeys = (type: TicketType) =>
  TICKET_FORMATS[type].filter((f) => f.required).map((f) => f.key);

/** Values that can be pre-filled as soon as the asset is chosen. */
export function initialDetails(type: TicketType, ctx: FillContext) {
  const out: Record<string, string> = {};
  for (const field of TICKET_FORMATS[type]) {
    const value = field.fill?.(ctx);
    if (value) out[field.key] = value;
  }
  return out;
}

/** Ticket details as readable [heading, value] pairs for the ticket list. */
export function listDetails(type: TicketType, details: Record<string, string>) {
  const fields = TICKET_FORMATS[type] ?? [];
  const known = new Set(fields.map((f) => f.key));
  const rows: [string, string][] = [];
  for (const field of fields) {
    const value = details[field.key];
    if (value && !field.hideInList) rows.push([field.label, value]);
  }
  for (const [key, value] of Object.entries(details)) {
    if (value && !known.has(key)) rows.push([key, value]);
  }
  return rows;
}
