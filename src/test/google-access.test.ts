import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getAccess, requireAccess, requireSuperAdmin } from "@/lib/access.server";
import { saveAppUserSchema } from "@/lib/access.shared";

function client(row: Record<string, unknown> | null, regions: string[] = []) {
  const eq = vi.fn().mockReturnThis();
  const query = {
    select: vi.fn().mockReturnThis(),
    eq,
    maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }),
    order: vi.fn().mockResolvedValue({
      data: regions.map((region_name) => ({ region_name })),
      error: null,
    }),
  };
  return {
    db: { from: vi.fn().mockReturnValue(query) } as unknown as SupabaseClient<Database>,
    eq,
  };
}

const authorized = {
  id: "app-user-id",
  email: "person@gmail.com",
  full_name: "Person",
  active: true,
  role: "user",
};

describe("Google account authorization uses existing app access", () => {
  it("does not grant access to an unknown signed-in account", async () => {
    const { db } = client(null);
    expect(await getAccess(db, "verified-google-user")).toBeNull();
    await expect(requireAccess(db, "verified-google-user")).rejects.toThrow("No access yet");
  });

  it("denies inactive Google accounts even when listed", async () => {
    const { db } = client({ ...authorized, active: false });
    await expect(requireAccess(db, "verified-google-user")).rejects.toThrow("No access yet");
  });

  it("uses the verified identity and assigned role and regions", async () => {
    const { db, eq } = client(authorized, ["Bangalore Region"]);
    expect(await requireAccess(db, "verified-google-user")).toMatchObject({
      role: "user",
      regions: ["Bangalore Region"],
      active: true,
    });
    expect(eq).toHaveBeenCalledWith("user_id", "verified-google-user");
    await expect(requireSuperAdmin(db, "verified-google-user")).rejects.toThrow("Super Admin");
  });

  it("allows the configured Gmail Super Admin without region assignments", async () => {
    const { db } = client({ ...authorized, email: "pingtosani@gmail.com", role: "super_admin" });
    expect(await requireSuperAdmin(db, "verified-admin-user")).toMatchObject({
      email: "pingtosani@gmail.com",
      role: "super_admin",
      regions: [],
    });
  });

  it("accepts authorizing a real Google email without creating a password", () => {
    expect(
      saveAppUserSchema.parse({
        fullName: "Person",
        email: "person@gmail.com",
        role: "user",
        active: true,
        regions: ["Bangalore Region"],
      }),
    ).toEqual({
      fullName: "Person",
      email: "person@gmail.com",
      role: "user",
      active: true,
      regions: ["Bangalore Region"],
    });
  });
});
