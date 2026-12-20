import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  RotateCcw,
  Search,
  AlertTriangle,
  Inbox,
  Pencil,
} from "lucide-react";
import { toast } from "sonner";
import { exportAssets, getAssetPage, getFilterOptions, updateAsset } from "@/lib/assets.functions";
import { FILTER_COLUMNS, VISIBLE_COLUMNS, type AssetRow } from "@/lib/assets.shared";
import { accessQuery } from "@/lib/access.functions";
import { canManageAssets } from "@/lib/access.shared";
import { ErrorBanner } from "@/components/page-bits";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";

export const Route = createFileRoute("/_authenticated/assets")({
  head: () => ({
    meta: [
      { title: "Assets — Asset Management System" },
      { name: "description", content: "Browse, search, filter and export every asset record." },
      { property: "og:title", content: "Assets — Asset Management System" },
      {
        property: "og:description",
        content: "Browse, search, filter and export every asset record.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AssetsPage,
});

const FILTER_LABELS: Record<string, string> = {
  asset_category: "All categories",
  asset_status: "All statuses",
  region_name: "All regions",
};
const ALL = "__all__";

function label(key: string) {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bFs\b/, "FS")
    .replace(/\bFar\b/, "FAR");
}

function AssetsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sortBy, setSortBy] = useState("id");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [selected, setSelected] = useState<AssetRow | null>(null);
  const [draft, setDraft] = useState<AssetRow | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const { data: access } = useSuspenseQuery(accessQuery);
  const canEdit = Boolean(access?.active && canManageAssets(access.role));
  const queryClient = useQueryClient();
  const saveAsset = useServerFn(updateAsset);
  const saveMutation = useMutation({
    mutationFn: saveAsset,
    onSuccess: (row) => {
      setSelected(row);
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: ["assets"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
      toast.success("Asset updated");
    },
  });

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchPage = useServerFn(getAssetPage);
  const fetchOptions = useServerFn(getFilterOptions);
  const runExport = useServerFn(exportAssets);
  const query = { page, pageSize, search, filters, sortBy, sortDir };

  const pageQ = useQuery({
    queryKey: ["assets", query],
    queryFn: () => fetchPage({ data: query }),
    placeholderData: keepPreviousData,
  });
  const optsQ = useQuery({
    queryKey: ["asset-filter-options"],
    queryFn: () => fetchOptions(),
    staleTime: 5 * 60_000,
  });

  const total = pageQ.data?.total ?? 0;
  const rows = pageQ.data?.rows ?? [];
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const error = pageQ.error
    ? "Couldn't reach the database."
    : (pageQ.data?.error ?? optsQ.data?.error ?? exportError);
  const hasFilters = !!searchInput || Object.values(filters).some(Boolean);

  function toggleSort(key: string) {
    if (sortBy === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else {
      setSortBy(key);
      setSortDir("asc");
    }
    setPage(1);
  }
  function reset() {
    setSearchInput("");
    setSearch("");
    setFilters({});
    setPage(1);
  }

  async function downloadCsv() {
    setExporting(true);
    setExportError(null);
    try {
      const res = await runExport({ data: query });
      if (res.error) {
        setExportError(res.error);
        return;
      }
      const keys = res.rows[0] ? Object.keys(res.rows[0]) : VISIBLE_COLUMNS.map((c) => c.key);
      const esc = (v: unknown) => {
        const s = v == null ? "" : String(v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const csv = [
        keys.join(","),
        ...res.rows.map((r) => keys.map((k) => esc(r[k])).join(",")),
      ].join("\n");
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `assets-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("Couldn't export assets.");
    } finally {
      setExporting(false);
    }
  }

  const pageNumbers = useMemo(() => {
    const set = new Set(
      [1, totalPages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= totalPages),
    );
    const sorted = [...set].sort((a, b) => a - b);
    const out: (number | "…")[] = [];
    sorted.forEach((n, i) => {
      const prev = sorted[i - 1];
      if (prev !== undefined && n - prev > 1) out.push("…");
      out.push(n);
    });
    return out;
  }, [page, totalPages]);

  return (
    <>
      <main className="mx-auto max-w-[1400px] px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Assets</h1>
            <p className="text-sm text-muted-foreground">
              Every device across branches and offices.
            </p>
          </div>
          <Button variant="outline" onClick={downloadCsv} disabled={exporting || total === 0}>
            <Download className="size-4" /> {exporting ? "Preparing…" : "Download Filtered CSV"}
          </Button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            <AlertTriangle className="size-4 shrink-0" /> {error}
          </div>
        )}

        <div className="mb-4 flex flex-wrap gap-2 rounded-lg border bg-card p-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search assets"
              className="pl-9"
              placeholder="Search FAR code, serial, employee, host, description…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>
          {FILTER_COLUMNS.map((col) => (
            <Select
              key={col}
              value={filters[col] || ALL}
              onValueChange={(v) => {
                setFilters((f) => ({ ...f, [col]: v === ALL ? "" : v }));
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[180px]" aria-label={FILTER_LABELS[col]}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{FILTER_LABELS[col]}</SelectItem>
                {(optsQ.data?.options[col] ?? []).map((v) => (
                  <SelectItem key={v} value={v}>
                    {v}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ))}
          <Button variant="ghost" onClick={reset} disabled={!hasFilters}>
            <RotateCcw className="size-4" /> Reset Filters
          </Button>
        </div>

        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left">
                <tr>
                  {VISIBLE_COLUMNS.map((c) => (
                    <th key={c.key} className="whitespace-nowrap px-3 py-2.5 font-medium">
                      <button
                        className="inline-flex items-center gap-1 hover:text-primary"
                        onClick={() => toggleSort(c.key)}
                      >
                        {c.label}
                        {sortBy === c.key ? (
                          sortDir === "asc" ? (
                            <ArrowUp className="size-3.5" />
                          ) : (
                            <ArrowDown className="size-3.5" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3.5 opacity-40" />
                        )}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={pageQ.isFetching && !pageQ.isLoading ? "opacity-60" : ""}>
                {pageQ.isLoading
                  ? Array.from({ length: 10 }).map((_, i) => (
                      <tr key={i} className="border-t">
                        {VISIBLE_COLUMNS.map((c) => (
                          <td key={c.key} className="px-3 py-3">
                            <Skeleton className="h-4 w-full" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : rows.map((r: AssetRow, i: number) => (
                      <tr
                        key={String(r["id"] ?? i)}
                        onClick={() => setSelected(r)}
                        className="cursor-pointer border-t hover:bg-accent/50"
                      >
                        {VISIBLE_COLUMNS.map((c) => (
                          <td
                            key={c.key}
                            className="max-w-[240px] truncate whitespace-nowrap px-3 py-2.5"
                          >
                            {c.key === "asset_status" && r[c.key] ? (
                              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                                {r[c.key]}
                              </span>
                            ) : (
                              (r[c.key] ?? <span className="text-muted-foreground">—</span>)
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {!pageQ.isLoading && rows.length === 0 && !error && (
            <div className="flex flex-col items-center gap-2 py-16 text-muted-foreground">
              <Inbox className="size-8" />
              <p>No records match your search or filters.</p>
              {hasFilters && (
                <Button variant="link" onClick={reset}>
                  Reset Filters
                </Button>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-3 text-sm">
            <div className="flex items-center gap-3 text-muted-foreground">
              <span>
                Showing {start.toLocaleString()}–{end.toLocaleString()} of {total.toLocaleString()}{" "}
                records
              </span>
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  setPageSize(Number(v));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-[110px]" aria-label="Rows per page">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[25, 50, 100].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n} / page
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              {pageNumbers.map((n, i) =>
                n === "…" ? (
                  <span key={`e${i}`} className="px-2 text-muted-foreground">
                    …
                  </span>
                ) : (
                  <Button
                    key={n}
                    size="sm"
                    variant={n === page ? "default" : "ghost"}
                    onClick={() => setPage(n)}
                    aria-current={n === page ? "page" : undefined}
                  >
                    {n}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      </main>

      <Sheet
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setDraft(null);
            saveMutation.reset();
          }
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>{selected?.["far_code"] ?? "Asset details"}</SheetTitle>
            <SheetDescription>
              {selected?.["description"] ?? "All fields for this record"}
            </SheetDescription>
          </SheetHeader>
          {draft ? (
            <form
              className="space-y-4 px-4 pb-6"
              onSubmit={(event) => {
                event.preventDefault();
                const id = Number(selected?.["id"]);
                if (!Number.isInteger(id) || id <= 0) return;
                const changes = Object.fromEntries(
                  Object.entries(draft).filter(([key]) => key !== "id"),
                );
                saveMutation.mutate({ data: { id, changes } });
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {VISIBLE_COLUMNS.filter((column) => column.key !== "id").map((column) => (
                  <div key={column.key} className="space-y-1">
                    <label
                      className="text-xs text-muted-foreground"
                      htmlFor={`asset-${column.key}`}
                    >
                      {column.label}
                    </label>
                    <Input
                      id={`asset-${column.key}`}
                      value={draft[column.key] ?? ""}
                      onChange={(event) =>
                        setDraft({ ...draft, [column.key]: event.target.value || null })
                      }
                    />
                  </div>
                ))}
              </div>
              {saveMutation.error ? (
                <ErrorBanner
                  message={
                    saveMutation.error instanceof Error
                      ? saveMutation.error.message
                      : "Couldn't update the asset."
                  }
                />
              ) : null}
              <div className="flex gap-2">
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? "Saving…" : "Save asset"}
                </Button>
                <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 pb-6 text-sm">
                {selected &&
                  Object.entries(selected).map(([k, v]) => (
                    <div key={k} className="min-w-0">
                      <dt className="text-xs text-muted-foreground">{label(k)}</dt>
                      <dd className="break-words font-medium">
                        {v ?? <span className="text-muted-foreground">—</span>}
                      </dd>
                    </div>
                  ))}
              </dl>
              {canEdit && selected?.["id"] ? (
                <div className="px-4 pb-6">
                  <Button onClick={() => setDraft({ ...selected })}>
                    <Pencil className="size-4" /> Edit asset
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
