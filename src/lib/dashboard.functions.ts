import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getDashboardStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { requireAccess } = await import("./access.server");
    const { fetchAssetAnalytics } = await import("./asset-analytics.server");
    return fetchAssetAnalytics(await requireAccess(context.supabase, context.userId));
  });
