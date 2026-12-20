import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getDashboardStats } from "@/lib/dashboard.functions";
import { Bars, PageHeader, Panel, RouteError, StatCard } from "@/components/page-bits";

const statsQuery = queryOptions({ queryKey: ["dashboard"], queryFn: () => getDashboardStats() });

export const Route = createFileRoute("/_authenticated/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(statsQuery),
  head: () => ({
    meta: [
      { title: "Dashboard — Asset Management System" },
      {
        name: "description",
        content:
          "View asset totals, availability, categories and regions for your permitted access.",
      },
      { property: "og:title", content: "Dashboard — Asset Management System" },
      {
        property: "og:description",
        content:
          "View asset totals, availability, categories and regions for your permitted access.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => <p className="text-sm text-muted-foreground">Loading dashboard…</p>,
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <p>Not found.</p>,
  component: Dashboard,
});

function Dashboard() {
  const { data } = useSuspenseQuery(statsQuery);
  return (
    <>
      <PageHeader title="Asset Overview" subtitle="Live summary for every region you can access." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Active assets" value={data.total} />
        <StatCard label="In use" value={data.inUse} />
        <StatCard label="In stock" value={data.inStock} />
        <StatCard label="Not physically found" value={data.notFound} />
        <StatCard label="Older than 6 years" value={data.olderThanSixYears} />
        <StatCard label="Branches" value={data.branches} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Assets by category">
          <Bars rows={data.categories} />
        </Panel>
        <Panel title="Purchases by year">
          <Bars
            rows={[...data.purchaseYears].sort((a, b) => b.name.localeCompare(a.name))}
            limit={12}
          />
        </Panel>
        <Panel title="Top regions">
          <Bars rows={data.regions} />
        </Panel>
        <Panel title="Assets per ROIT">
          <Bars rows={data.roit} />
        </Panel>
      </div>
    </>
  );
}
