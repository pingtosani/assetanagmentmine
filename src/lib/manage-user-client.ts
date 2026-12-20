import { supabase } from "@/integrations/supabase/client";

export async function callManageUser(payload: Record<string, unknown>) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error("Sign in again to manage users.");
  const response = await fetch(
    `${import.meta.env["VITE_SUPABASE_URL"] as string}/functions/v1/manage-user`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
  const body = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok || body?.error) {
    throw new Error(body?.error ?? `Request failed (${response.status})`);
  }
  return body;
}
