import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { exportAssetRegionReport, exportTicketReport, getReports } from "@/lib/reports.functions";
import { TICKET_STATUSES } from "@/lib/tickets.shared";
import { downloadCsv } from "@/lib/download";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bars, PageHeader, Panel, RouteError } from "@/components/page-bits";

const search = z.object({ from: z.string().optional(), to: z.string().optional() });
const clean = (s: { from?: string | undefined; to?: string | undefined }) => ({
  ...(s.from ? { from: s.from } : {}),
  ...(s.to ? { to: s.to } : {}),
});
const reportQuery = (range: { from?: string; to?: string }) =>
  queryOptions({ queryKey: ["reports", range], queryFn: () => getReports({ data: range }) });

export const Route = createFileRoute("/_authenticated/reports")({
  validateSearch: search,
  loaderDeps: ({ search }) => clean(search),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(reportQuery(deps)),
  head: () => ({
    meta: [
      { title: "Reports — Asset Management System" },
      {
        name: "description",
        content:
          "Review ticket and asset reports for your assigned regions and download CSV exports.",
      },
      { property: "og:title", content: "Reports — Asset Management System" },
      {
        property: "og:description",
        content:
          "Review ticket and asset reports for your assigned regions and download CSV exports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => <p className="text-sm text-muted-foreground">Loading reports…</p>,
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <p>Not found.</p>,
  component: ReportsPage,
});

function ReportsPage() {
  const range = clean(Route.useSearch());
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(reportQuery(range));
  const exportTickets = useServerFn(exportTicketReport);
  const exportRegions = useServerFn(exportAssetRegionReport);
  return (
    <>
      <PageHeader
        title="Reports & Analytics"
        actions={
          <>
            <Button
              variant="outline"
              onClick={async () =>
                downloadCsv("ticket-report.csv", await exportTickets({ data: range }))
              }
            >
              Download tickets CSV
            </Button>
            <Button
              variant="outline"
              onClick={async () => downloadCsv("assets-by-region.csv", await exportRegions())}
            >
              Download regions CSV
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="text-sm">
          From
          <Input
            type="date"
            value={range.from ?? ""}
            onChange={(e) =>
              navigate({ to: ".", search: (p) => ({ ...p, from: e.target.value || undefined }) })
            }
          />
        </label>
        <label className="text-sm">
          To
          <Input
            type="date"
            value={range.to ?? ""}
            onChange={(e) =>
              navigate({ to: ".", search: (p) => ({ ...p, to: e.target.value || undefined }) })
            }
          />
        </label>
        <Button variant="ghost" onClick={() => navigate({ to: ".", search: {} })}>
          Clear dates
        </Button>
      </div>
      <Panel title="Tickets by type and status" className="mb-4">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="p-2">Type</th>
                {TICKET_STATUSES.map((s) => (
                  <th key={s} className="p-2">
                    {s}
                  </th>
                ))}
                <th className="p-2">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.byType.map((row) => (
                <tr key={row.type} className="border-t">
                  <td className="p-2 font-medium">{row.type}</td>
                  {TICKET_STATUSES.map((s) => (
                    <td key={s} className="p-2 tabular-nums">
                      {(row as Record<string, unknown>)[s] as number}
                    </td>
                  ))}
                  <td className="p-2 font-semibold tabular-nums">{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Tickets per month">
          <Bars rows={data.months} limit={24} />
        </Panel>
        <Panel title="Tickets per region">
          <Bars rows={data.regions} />
        </Panel>
        <Panel title="Assets by region">
          <Bars rows={data.assets.regions} limit={15} />
        </Panel>
        <Panel title="Assets by category">
          <Bars rows={data.assets.categories} limit={15} />
        </Panel>
      </div>
    </>
  );
}
