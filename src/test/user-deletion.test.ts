import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), from: vi.fn(), deleteAuth: vi.fn() }));
vi.mock("@/lib/access.server", () => ({ requireSuperAdmin: mocks.requireAdmin }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from: mocks.from, auth: { admin: { deleteUser: mocks.deleteAuth } } },
}));
import { deleteAppUser } from "@/lib/users.server";

const db = {} as SupabaseClient<Database>;
const target = { id: "target-row", user_id: "target-auth", role: "user", active: true };
let row: typeof target | null;
let count: number;
let deletionError: object | null;
let removed: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.resetAllMocks();
  row = { ...target };
  count = 1;
  deletionError = null;
  removed = vi.fn();
  mocks.requireAdmin.mockResolvedValue({ id: "caller-row", role: "super_admin", active: true });
  mocks.deleteAuth.mockResolvedValue({ error: null });
  mocks.from.mockImplementation(() => {
    let deleting = false;
    const query = {
      select: vi.fn(() => query),
      eq: vi.fn(() => {
        if (deleting) {
          removed();
          return Promise.resolve({ error: deletionError });
        }
        return query;
      }),
      neq: vi.fn(async () => ({ count, error: null })),
      maybeSingle: vi.fn(async () => ({ data: row, error: null })),
      delete: vi.fn(() => {
        deleting = true;
        return query;
      }),
    };
    return query;
  });
});

describe("account deletion", () => {
  it("requires an active Super Admin before looking up or deleting accounts", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("Super Admin access is required."));
    await expect(deleteAppUser(db, "caller-auth", target.id)).rejects.toThrow("Super Admin");
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("blocks self-deletion on the server", async () => {
    row = { ...target, user_id: "caller-auth" };
    await expect(deleteAppUser(db, "caller-auth", target.id)).rejects.toThrow("own account");
    expect(mocks.deleteAuth).not.toHaveBeenCalled();
    expect(removed).not.toHaveBeenCalled();
  });
  it("keeps at least one active Super Admin", async () => {
    row = { ...target, role: "super_admin" };
    count = 0;
    await expect(deleteAppUser(db, "caller-auth", target.id)).rejects.toThrow("at least one");
    expect(mocks.deleteAuth).not.toHaveBeenCalled();
  });
  it("deletes a linked account and its access entry, not historical tickets", async () => {
    await expect(deleteAppUser(db, "caller-auth", target.id)).resolves.toEqual({ ok: true });
    expect(mocks.deleteAuth).toHaveBeenCalledWith("target-auth");
    expect(removed).toHaveBeenCalledOnce();
    expect(mocks.from.mock.calls.every(([table]) => table === "app_users")).toBe(true);
  });
  it("removes authorized users who have not created a sign-in account", async () => {
    row = { ...target, user_id: null } as unknown as typeof target;
    await deleteAppUser(db, "caller-auth", target.id);
    expect(mocks.deleteAuth).not.toHaveBeenCalled();
    expect(removed).toHaveBeenCalledOnce();
  });
  it("does not remove app access when Auth deletion fails", async () => {
    mocks.deleteAuth.mockResolvedValue({ error: { code: "unexpected_failure" } });
    await expect(deleteAppUser(db, "caller-auth", target.id)).rejects.toThrow("sign-in account");
    expect(removed).not.toHaveBeenCalled();
  });
  it("supports retrying access cleanup after the Auth account was removed", async () => {
    mocks.deleteAuth.mockResolvedValue({ error: { code: "user_not_found" } });
    await expect(deleteAppUser(db, "caller-auth", target.id)).resolves.toEqual({ ok: true });
    expect(removed).toHaveBeenCalledOnce();
  });
  it("reports incomplete cleanup rather than claiming success", async () => {
    deletionError = { message: "unavailable" };
    await expect(deleteAppUser(db, "caller-auth", target.id)).rejects.toThrow("cleanup failed");
  });
});
