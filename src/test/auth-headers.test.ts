import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSession, register } = vi.hoisted(() => ({ getSession: vi.fn(), register: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { getSession } } }));
vi.mock("@tanstack/react-start", () => ({ createMiddleware: () => ({ client: register }) }));
import "@/lib/auth-headers";

describe("Authenticated request headers", () => {
  beforeEach(() => getSession.mockReset());
  it("sends a signed-in session as an HTTP bearer header", async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: "test-session" } } });
    const next = vi.fn();
    await register.mock.calls[0]![0]({ next });
    expect(next).toHaveBeenCalledWith({ headers: { Authorization: "Bearer test-session" } });
  });
  it("does not invent credentials for a signed-out visitor", async () => {
    getSession.mockResolvedValue({ data: { session: null } });
    const next = vi.fn();
    await register.mock.calls[0]![0]({ next });
    expect(next).toHaveBeenCalledWith({ headers: {} });
  });
});