import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { accessQuery } from "@/lib/access.functions";
import { isSuperAdminUser, mustSetPassword } from "@/lib/access.shared";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth", search: {} });
    const superAdmin = isSuperAdminUser(user);
    if (mustSetPassword(user) && location.pathname !== "/set-password")
      throw redirect({ to: "/set-password" });
    if (!mustSetPassword(user) && location.pathname === "/set-password")
      throw redirect({ to: superAdmin ? "/users" : "/" });
    const access = await context.queryClient.ensureQueryData(accessQuery);
    if (!access?.active && location.pathname !== "/no-access") throw redirect({ to: "/no-access" });
    if (access?.active && location.pathname === "/no-access") throw redirect({ to: "/" });
    if (location.pathname === "/users" && !superAdmin && access?.role !== "super_admin")
      throw redirect({ to: "/" });
  },
  component: AppShell,
});
