import { describe, expect, it } from "vitest";
import {
  TICKET_FORMATS,
  codePrefix,
  initialDetails,
  listDetails,
  requiredKeys,
} from "@/lib/ticket-formats";
import {
  TICKET_TYPES,
  createTicketSchema,
  rankLookupChoices,
  type AssetChoice,
} from "@/lib/tickets.shared";

const asset: AssetChoice = {
  id: 7,
  farCode: "LPT0004036",
  description: "Laptop",
  serialNumber: "PW0P3R4F",
  employeeName: "Prabha M",
  employeeId: "GK103015",
  branchName: "Stock Room-Head Office",
  branchId: "IN0020005",
  regionName: "STOCK ROOM",
  farLocation: null,
  tlName: "SUDHEER",
};
const ctx = { asset, staffName: "Basavaraj" };

describe("ticket formats follow the Excel sheets", () => {
  it("has a format for every ticket type with the sheet headings", () => {
    for (const type of TICKET_TYPES) expect(TICKET_FORMATS[type].length).toBeGreaterThan(6);
    const heads = (t: (typeof TICKET_TYPES)[number]) => TICKET_FORMATS[t].map((f) => f.label);
    expect(heads("Location Transfer")).toContain("To Location Code (New)");
    expect(heads("User Transfer")).toContain("User From Code (D-1)");
    expect(heads("Serial Number Update")).toContain("SL Number AS PER ASSET");
    expect(heads("Asset Deletion")).toContain("Decommission Date");
    expect(heads("Asset Deletion")).toContain("IOM");
  });

  it("derives lookup code and short heading from the asset code", () => {
    expect(codePrefix("COM0003518")).toBe("COM");
    expect(codePrefix("LPT0004036")).toBe("LPT");
    expect(codePrefix(null)).toBe("");
  });

  it("pre-fills known columns from the chosen asset", () => {
    const user = initialDetails("User Transfer", ctx);
    expect(user).toMatchObject({
      staffName: "Basavaraj",
      assetCode: "LPT0004036",
      lookupCode: "LPT",
      shortHeading: "LPT",
      userFromName: "Prabha M",
      userFromCode: "GK103015",
      serialNumber: "PW0P3R4F",
      assetNoteCode: "User Transfer",
    });
    const loc = initialDetails("Location Transfer", ctx);
    expect(loc).toMatchObject({
      locationFromName: "Stock Room-Head Office",
      locationFromCode: "IN0020005",
      assetNoteCode: "Asset Transfer",
    });
    expect(initialDetails("Asset Deletion", ctx)["tl"]).toBe("SUDHEER");
    expect(initialDetails("Serial Number Update", ctx)["serialNumberAsPerFar"]).toBe("PW0P3R4F");
  });

  it("uses NA when the asset has no user yet", () => {
    const out = initialDetails("User Transfer", {
      ...ctx,
      asset: { ...asset, employeeName: null, employeeId: null },
    });
    expect(out["userFromName"]).toBe("NA");
    expect(out["userFromCode"]).toBe("NA");
  });

  it("Move to retired / Moved to stock set the To user to NA", () => {
    const note = TICKET_FORMATS["User Transfer"].find((f) => f.key === "assetNoteCode");
    expect(note?.effects?.["Move to retired"]).toEqual({ userToName: "NA", userToCode: "NA" });
    expect(note?.effects?.["Moved to stock"]).toEqual({ userToName: "NA", userToCode: "NA" });
  });

  it("server validation enforces the required columns of each type", () => {
    const base = { assetId: 7, details: { staffName: "Basavaraj" } };
    const bad = createTicketSchema.safeParse({ ...base, ticketType: "Location Transfer" });
    expect(bad.success).toBe(false);
    const good = createTicketSchema.safeParse({
      ...base,
      ticketType: "Location Transfer",
      details: {
        staffName: "Basavaraj",
        locationFromName: "Stock Room-Head Office",
        locationFromCode: "IN0020005",
        locationToName: "Barabanki",
        locationToCode: "IN0013695",
      },
    });
    expect(good.success).toBe(true);
    expect(requiredKeys("Asset Deletion")).toEqual(["staffName", "reason"]);
    expect(requiredKeys("Serial Number Update")).toEqual(["staffName", "newSerialNumber"]);
  });

  it("shows headings and hides duplicated columns in the ticket list", () => {
    const rows = listDetails("User Transfer", {
      staffName: "Basavaraj",
      assetCode: "LPT0004036",
      userToName: "NA",
      remarks: "old note",
    });
    expect(rows).toContainEqual(["Staff Name", "Basavaraj"]);
    expect(rows).toContainEqual(["To User Name", "NA"]);
    expect(rows).toContainEqual(["remarks", "old note"]);
    expect(rows.map((r) => r[0])).not.toContain("Asset Code");
  });

  it("searches branches and people from both name and code fields", () => {
    const lookupFields = (type: (typeof TICKET_TYPES)[number]) =>
      TICKET_FORMATS[type].filter((f) => f.lookup);
    const loc = lookupFields("Location Transfer").map((f) => f.key);
    expect(loc).toEqual(
      expect.arrayContaining([
        "locationFromName",
        "locationFromCode",
        "locationToName",
        "locationToCode",
      ]),
    );
    const usr = lookupFields("User Transfer").map((f) => f.key);
    expect(usr).toEqual(
      expect.arrayContaining(["userFromName", "userFromCode", "userToName", "userToCode"]),
    );
    for (const f of lookupFields("User Transfer")) expect(f.lookup?.kind).toBe("employees");
  });
});

describe("lookup ranking", () => {
  it("removes duplicates by code, keeps details and puts best matches first", () => {
    const out = rankLookupChoices(
      [
        { code: "IN0013695", name: "Barabanki", detail: null },
        { code: "in0013695", name: "Barabanki", detail: "Lucknow Division" },
        { code: "IN0013724", name: "New Barabanki", detail: "Lucknow Division" },
        { code: "IN0099999", name: "Old Barabanki Road", detail: null },
        { code: "", name: "No code", detail: null },
        { code: "X1", name: "", detail: null },
      ],
      "bara",
    );
    expect(out.map((c) => c.code)).toEqual(["IN0013695", "IN0013724", "IN0099999"]);
    expect(out[0]?.detail).toBe("Lucknow Division");
  });

  it("matches an exact code first and limits the list", () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({
      code: `GK${i}`,
      name: `Person ${i}`,
      detail: null,
    }));
    expect(rankLookupChoices(rows, "GK7")[0]?.code).toBe("GK7");
    expect(rankLookupChoices(rows, "person")).toHaveLength(15);
  });
});
