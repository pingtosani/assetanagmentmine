import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import {
  changeTicketStatus,
  getTickets,
  raiseTicket,
  searchTicketAssets,
  searchTicketLookup,
} from "@/lib/tickets.functions";
import {
  TICKET_STATUSES,
  TICKET_TYPES,
  type AssetChoice,
  type LookupChoice,
  type LookupKind,
  type TicketStatus,
  type TicketType,
} from "@/lib/tickets.shared";
import { accessQuery } from "@/lib/access.functions";
import { initialDetails, listDetails, ticketFields, type TicketField } from "@/lib/ticket-formats";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ErrorBanner, PageHeader, Panel, RouteError } from "@/components/page-bits";

const search = z.object({ status: z.string().optional(), type: z.string().optional() });
type Filter = { status?: TicketStatus; ticketType?: TicketType };
const toFilter = (s: { status?: string | undefined; type?: string | undefined }): Filter => ({
  ...((TICKET_STATUSES as readonly string[]).includes(s.status ?? "")
    ? { status: s.status as TicketStatus }
    : {}),
  ...((TICKET_TYPES as readonly string[]).includes(s.type ?? "")
    ? { ticketType: s.type as TicketType }
    : {}),
});
const ticketsQuery = (f: Filter) =>
  queryOptions({ queryKey: ["tickets", f], queryFn: () => getTickets({ data: f }) });

export const Route = createFileRoute("/_authenticated/tickets")({
  validateSearch: search,
  loaderDeps: ({ search }) => toFilter(search),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(ticketsQuery(deps)),
  head: () => ({
    meta: [
      { title: "Tickets — Asset Management System" },
      {
        name: "description",
        content: "Raise and manage asset tickets within your assigned regions.",
      },
      { property: "og:title", content: "Tickets — Asset Management System" },
      {
        property: "og:description",
        content: "Raise and manage asset tickets within your assigned regions.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  pendingComponent: () => <p className="text-sm text-muted-foreground">Loading tickets…</p>,
  errorComponent: ({ error }) => <RouteError error={error} />,
  notFoundComponent: () => <p>Not found.</p>,
  component: TicketsPage,
});

function TicketsPage() {
  const s = Route.useSearch();
  const filter = toFilter(s);
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(ticketsQuery(filter));
  const qc = useQueryClient();
  const change = useServerFn(changeTicketStatus);
  const status = useMutation({
    mutationFn: change,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tickets"] });
      void qc.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Ticket updated");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
  });
  const [raiseType, setRaiseType] = useState<TicketType | null>(null);
  const [picker, setPicker] = useState(false);

  return (
    <>
      <PageHeader
        title="Tickets"
        subtitle={`${data.total} tickets`}
        actions={<Button onClick={() => setPicker(true)}>Raise ticket</Button>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <select
          aria-label="Status"
          className="h-9 rounded-md border bg-background px-2 text-sm"
          value={s.status ?? ""}
          onChange={(e) =>
            navigate({ to: ".", search: (p) => ({ ...p, status: e.target.value || undefined }) })
          }
        >
          <option value="">All statuses</option>
          {TICKET_STATUSES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select
          aria-label="Type"
          className="h-9 rounded-md border bg-background px-2 text-sm"
          value={s.type ?? ""}
          onChange={(e) =>
            navigate({ to: ".", search: (p) => ({ ...p, type: e.target.value || undefined }) })
          }
        >
          <option value="">All types</option>
          {TICKET_TYPES.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <Button variant="ghost" onClick={() => navigate({ to: ".", search: {} })}>
          Reset Filters
        </Button>
      </div>
      <Panel>
        {data.rows.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            No tickets match these filters.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr>
                  <th className="p-2">#</th>
                  <th className="p-2">Type</th>
                  <th className="p-2">Asset</th>
                  <th className="p-2">Region</th>
                  <th className="p-2">Details</th>
                  <th className="p-2">Raised</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((t) => (
                  <tr key={t.id} className="border-t align-top">
                    <td className="p-2 font-mono">TK-{t.ticketNumber}</td>
                    <td className="p-2">{t.ticketType}</td>
                    <td className="p-2">
                      <div className="font-medium">{t.farCode}</div>
                      <div className="text-xs text-muted-foreground">{t.assetDescription}</div>
                    </td>
                    <td className="p-2">{t.regionName ?? "—"}</td>
                    <td className="p-2 text-xs">
                      {listDetails(t.ticketType, t.details).map(([label, value]) => (
                        <div key={label}>
                          <span className="text-muted-foreground">{label}:</span> {value}
                        </div>
                      ))}
                    </td>
                    <td className="p-2 whitespace-nowrap">
                      {new Date(t.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-2">
                      {data.isAdmin ? (
                        <select
                          aria-label={`Status for TK-${t.ticketNumber}`}
                          className="h-8 rounded-md border bg-background px-1"
                          value={t.status}
                          onChange={(e) =>
                            status.mutate({
                              data: { id: t.id, status: e.target.value as TicketStatus },
                            })
                          }
                        >
                          {TICKET_STATUSES.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-accent px-2 py-0.5 text-xs">{t.status}</span>
                          {t.status === "Open" ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                status.mutate({ data: { id: t.id, status: "Cancelled" } })
                              }
                            >
                              Cancel
                            </Button>
                          ) : null}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Dialog open={picker} onOpenChange={setPicker}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Raise a ticket</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            {TICKET_TYPES.map((t) => (
              <Button
                key={t}
                variant="outline"
                className="h-16 whitespace-normal"
                onClick={() => {
                  setPicker(false);
                  setRaiseType(t);
                }}
              >
                {t}
              </Button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      {raiseType ? <RaiseForm type={raiseType} onClose={() => setRaiseType(null)} /> : null}
    </>
  );
}

function RaiseForm({ type, onClose }: { type: TicketType; onClose: () => void }) {
  const [text, setText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [asset, setAsset] = useState<AssetChoice | null>(null);
  const [details, setDetails] = useState<Record<string, string>>({});
  const searchFn = useServerFn(searchTicketAssets);
  const raise = useServerFn(raiseTicket);
  const qc = useQueryClient();
  const access = useQuery(accessQuery);
  const staffName = access.data?.fullName ?? "";
  const fields = ticketFields(type);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(text.trim()), 300);
    return () => clearTimeout(id);
  }, [text]);
  // Fill Staff Name as soon as the person's name is known.
  useEffect(() => {
    if (staffName) {
      setDetails((prev) => (prev["staffName"] ? prev : { ...prev, staffName }));
    }
  }, [staffName]);
  const results = useQuery({
    queryKey: ["ticket-assets", debounced],
    queryFn: () => searchFn({ data: { search: debounced } }),
    enabled: debounced.length >= 2 && !asset,
  });
  const submit = useMutation({
    mutationFn: raise,
    onSuccess: (t) => {
      void qc.invalidateQueries({ queryKey: ["tickets"] });
      void qc.invalidateQueries({ queryKey: ["reports"] });
      toast.success(`Ticket TK-${t.ticketNumber} raised`);
      onClose();
    },
  });

  function chooseAsset(a: AssetChoice) {
    setAsset(a);
    setDetails((prev) => {
      const typed: Record<string, string> = {};
      for (const field of fields) {
        const value = prev[field.key];
        if (!field.fill && value) typed[field.key] = value;
      }
      return { ...typed, ...initialDetails(type, { asset: a, staffName }) };
    });
  }

  function setField(field: TicketField, value: string) {
    setDetails((prev) => {
      const next = { ...prev, [field.key]: value };
      const effect = field.effects?.[value];
      if (effect) Object.assign(next, effect);
      return next;
    });
  }

  /** Picking a search result fills the name and the code together. */
  function pickChoice(field: TicketField, choice: LookupChoice) {
    if (!field.lookup) return;
    const { nameKey, codeKey } = field.lookup;
    setDetails((prev) => ({ ...prev, [nameKey]: choice.name, [codeKey]: choice.code }));
  }

  function renderField(field: TicketField) {
    const id = `ticket-${field.key}`;
    const value = details[field.key] ?? "";
    const options = field.suggestions ?? [];
    return (
      <div key={field.key} className={field.kind === "textarea" ? "sm:col-span-2" : undefined}>
        <label className="text-sm font-medium" htmlFor={id}>
          {field.label}
          {field.required ? <span className="text-destructive"> *</span> : null}
        </label>
        {field.kind === "textarea" ? (
          <Textarea
            id={id}
            required={field.required}
            value={value}
            onChange={(e) => setField(field, e.target.value)}
          />
        ) : field.lookup ? (
          <LookupInput
            id={id}
            kind={field.lookup.kind}
            required={field.required}
            value={value}
            onType={(v) => setField(field, v)}
            onPick={(choice) => pickChoice(field, choice)}
          />
        ) : (
          <>
            <Input
              id={id}
              type={field.kind === "date" ? "date" : "text"}
              required={field.required}
              readOnly={field.readOnly}
              className={field.readOnly ? "bg-muted" : undefined}
              list={options.length ? `${id}-options` : undefined}
              value={value}
              onChange={(e) => setField(field, e.target.value)}
            />
            {options.length ? (
              <datalist id={`${id}-options`}>
                {options.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
            ) : null}
          </>
        )}
      </div>
    );
  }

  const mainFields = fields.filter((f) => f.group !== "disposal");
  const disposalFields = fields.filter((f) => f.group === "disposal");

  return (
    <Dialog
      open
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{type}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (asset) submit.mutate({ data: { assetId: asset.id, ticketType: type, details } });
          }}
        >
          {asset ? (
            <div className="rounded-md border bg-accent/40 p-3 text-sm">
              <div className="font-medium">{asset.farCode}</div>
              <div className="text-muted-foreground">
                {asset.description} · S/N {asset.serialNumber ?? "—"}
              </div>
              <div className="text-muted-foreground">
                {asset.employeeName ?? "—"} ({asset.employeeId ?? "—"}) · {asset.branchName ?? "—"}
              </div>
              <Button type="button" size="sm" variant="ghost" onClick={() => setAsset(null)}>
                Change asset
              </Button>
            </div>
          ) : (
            <div>
              <label className="text-sm font-medium" htmlFor="asset-search">
                Search asset
              </label>
              <Input
                id="asset-search"
                placeholder="FAR code, serial number, employee name or ID, branch…"
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              {results.data?.length ? (
                <ul className="mt-1 max-h-56 overflow-y-auto rounded-md border">
                  {results.data.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        className="w-full p-2 text-left text-sm hover:bg-accent"
                        onClick={() => chooseAsset(a)}
                      >
                        <span className="font-medium">{a.farCode}</span> · {a.serialNumber ?? "—"}
                        <div className="text-xs text-muted-foreground">
                          {a.description} · {a.employeeName ?? "No user"}
                          {a.employeeId ? ` (${a.employeeId})` : ""} · {a.branchName ?? "—"}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : debounced.length >= 2 && results.isSuccess ? (
                <p className="mt-1 text-xs text-muted-foreground">No assets found.</p>
              ) : null}
              <p className="mt-2 text-xs text-muted-foreground">
                Type at least 2 characters. Choose an asset and its present details fill in below;
                change only what needs updating.
              </p>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">{mainFields.map(renderField)}</div>
          {disposalFields.length ? (
            <details className="rounded-md border p-3">
              <summary className="cursor-pointer text-sm font-medium">
                Disposal details (fill if available)
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {disposalFields.map(renderField)}
              </div>
            </details>
          ) : null}
          {submit.error ? (
            <ErrorBanner
              message={
                submit.error instanceof Error ? submit.error.message : "Couldn't raise the ticket."
              }
            />
          ) : null}
          <Button type="submit" disabled={!asset || submit.isPending} className="w-full">
            {submit.isPending ? "Submitting…" : "Submit ticket"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LookupInput({
  id,
  kind,
  value,
  required,
  onType,
  onPick,
}: {
  id: string;
  kind: LookupKind;
  value: string;
  required?: boolean | undefined;
  onType: (value: string) => void;
  onPick: (choice: LookupChoice) => void;
}) {
  const searchFn = useServerFn(searchTicketLookup);
  const [open, setOpen] = useState(false);
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value.trim()), 250);
    return () => clearTimeout(t);
  }, [value]);
  const results = useQuery({
    queryKey: ["ticket-lookup", kind, debounced],
    queryFn: () => searchFn({ data: { kind, search: debounced } }),
    enabled: open && debounced.length >= 1,
    staleTime: 30_000,
  });
  return (
    <div className="relative">
      <Input
        id={id}
        autoComplete="off"
        required={required}
        value={value}
        placeholder={kind === "branches" ? "Type branch name or code" : "Type name or ID"}
        onChange={(e) => {
          onType(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && debounced.length >= 1 ? (
        <ul
          role="listbox"
          className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-md border bg-popover text-popover-foreground shadow-md"
        >
          {results.isFetching && !results.data ? (
            <li className="p-2 text-xs text-muted-foreground">Searching…</li>
          ) : results.data?.length ? (
            results.data.map((choice) => (
              <li key={choice.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="w-full p-2 text-left text-sm hover:bg-accent"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onPick(choice);
                    setOpen(false);
                  }}
                >
                  <span className="font-medium">{choice.name}</span>
                  <span className="text-muted-foreground"> · {choice.code}</span>
                  {choice.detail ? (
                    <div className="text-xs text-muted-foreground">{choice.detail}</div>
                  ) : null}
                </button>
              </li>
            ))
          ) : (
            <li className="p-2 text-xs text-muted-foreground">
              No match found. You can type the value yourself.
            </li>
          )}
        </ul>
      ) : null}
    </div>
  );
}
