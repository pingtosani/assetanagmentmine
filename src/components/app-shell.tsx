import { useEffect, useState } from "react";
import { Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { LogOut, Package, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { accessQuery } from "@/lib/access.functions";
import { ROLE_LABELS } from "@/lib/access.shared";
import { Button } from "@/components/ui/button";

const NAV = [
  { to: "/", label: "Dashboard" },
  { to: "/assets", label: "Assets" },
  { to: "/tickets", label: "Tickets" },
  { to: "/reports", label: "Reports" },
  { to: "/users", label: "Users" },
] as const;

export function AppShell() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: access } = useSuspenseQuery(accessQuery);
  const [email, setEmail] = useState("");
  const items = access?.active
    ? NAV.filter((item) => item.to !== "/users" || access.role === "super_admin")
    : [];

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", search: {}, replace: true });
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-[1400px] flex-wrap items-center gap-3 px-4 py-2">
          <Link
            to={access?.active ? "/" : "/no-access"}
            className="flex shrink-0 items-center gap-2"
            aria-label="Asset Management"
          >
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Package className="size-4" />
            </span>
            <span className="hidden text-sm font-semibold lg:inline">Asset Management</span>
          </Link>
          <nav
            className="flex min-w-0 flex-1 gap-1 overflow-x-auto text-sm"
            aria-label="Main navigation"
          >
            {items.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: true }}
                activeProps={{ className: "bg-accent font-medium text-accent-foreground" }}
                inactiveProps={{
                  className: "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                }}
                className="whitespace-nowrap rounded-md px-3 py-1.5 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {access?.active ? (
              <span className="hidden rounded-full bg-accent px-2 py-1 text-xs text-accent-foreground sm:inline">
                {ROLE_LABELS[access.role]}
              </span>
            ) : null}
            <span className="hidden max-w-40 truncate text-xs text-muted-foreground md:block">
              {email}
            </span>
            <UserRound className="size-4 text-muted-foreground" />
            <Button
              variant="ghost"
              size="icon"
              onClick={signOut}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  );
}
