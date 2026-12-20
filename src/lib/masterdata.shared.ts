import { z } from "zod";

export const MASTER_KINDS = ["branches", "employees", "asset_types"] as const;
export type MasterKind = (typeof MASTER_KINDS)[number];
export type MasterRow = { id: string } & Record<string, string | null>;
export type MasterData = Record<MasterKind, MasterRow[]>;

type Field = { key: string; label: string; required: boolean };
export const MASTER_CONFIG: Record<
  MasterKind,
  { label: string; singular: string; fields: Field[] }
> = {
  branches: {
    label: "Branches",
    singular: "branch",
    fields: [
      { key: "branch_id", label: "Branch code", required: true },
      { key: "branch_name", label: "Branch name", required: true },
      { key: "region_name", label: "Region", required: false },
      { key: "state", label: "State", required: false },
    ],
  },
  employees: {
    label: "Employees",
    singular: "employee",
    fields: [
      { key: "employee_id", label: "Employee code", required: true },
      { key: "employee_name", label: "Employee name", required: true },
      { key: "department", label: "Department", required: false },
    ],
  },
  asset_types: {
    label: "Asset Types",
    singular: "asset type",
    fields: [{ key: "name", label: "Type name", required: true }],
  },
};

export const saveMasterSchema = z.object({
  kind: z.enum(MASTER_KINDS),
  id: z.string().uuid().optional(),
  values: z.record(z.string(), z.string().trim().max(200)),
});
export type SaveMasterInput = z.infer<typeof saveMasterSchema>;

export const deleteMasterSchema = z.object({
  kind: z.enum(MASTER_KINDS),
  id: z.string().uuid(),
});

/** Cleans a submitted entry down to the kind's own fields, or names the first missing one. */
export function masterValues(
  kind: MasterKind,
  values: Record<string, string>,
): { values: Record<string, string | null> } | { error: string } {
  const out: Record<string, string | null> = {};
  for (const field of MASTER_CONFIG[kind].fields) {
    const value = values[field.key]?.trim() ?? "";
    if (field.required && !value) return { error: `${field.label} is required.` };
    out[field.key] = value || null;
  }
  return { values: out };
}
