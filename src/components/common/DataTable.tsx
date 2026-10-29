import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Save,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { NativeSelect } from "@/components/common/FormField";
import { EmptyState, ErrorState } from "@/components/common/States";
import { Skeleton } from "@/components/ui/skeleton";
import { downloadCsv, toCsv } from "@/lib/csv";
import { usePreference } from "@/lib/preferences";
import { cn } from "@/lib/utils";

export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | null | undefined;
  csv?: (row: T) => string | number | null | undefined;
  className?: string;
  hideOnMobile?: boolean;
};

export type TableFilter<T> = {
  id: string;
  label: string;
  options: { value: string; label: string }[];
  predicate: (row: T, value: string) => boolean;
};

export type SortState = { id: string; dir: "asc" | "desc" };

type SavedView = { sort?: SortState | undefined; filters?: Record<string, string> | undefined };

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchText,
  searchPlaceholder = "Search…",
  filters = [],
  defaultSort,
  customSorts,
  pageSize = 20,
  onRowClick,
  rowClassName,
  rowActions,
  exportName,
  toolbar,
  emptyTitle = "No records yet",
  emptyDescription,
  emptyAction,
  isLoading,
  error,
  onRetry,
  viewKey,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  searchText?: (row: T) => string;
  searchPlaceholder?: string;
  filters?: TableFilter<T>[];
  defaultSort?: SortState;
  /** Named sorts not tied to a column (e.g. urgency-first). */
  customSorts?: { id: string; label: string; compare: (a: T, b: T) => number }[];
  pageSize?: number;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  rowActions?: (row: T) => ReactNode;
  exportName?: string;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: ReactNode;
  emptyAction?: ReactNode;
  isLoading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** When set, users can save their preferred sort and filters. */
  viewKey?: string;
}) {
  const saved = usePreference<SavedView>(`view:${viewKey ?? "none"}`, {});
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortState | undefined>(defaultSort);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(pageSize);
  const [appliedSaved, setAppliedSaved] = useState(false);

  useEffect(() => {
    if (!viewKey || appliedSaved || saved.isLoading) return;
    if (saved.isSaved) {
      if (saved.value.sort) setSort(saved.value.sort);
      if (saved.value.filters) setFilterValues(saved.value.filters);
    }
    setAppliedSaved(true);
  }, [viewKey, appliedSaved, saved.isLoading, saved.isSaved, saved.value]);

  const processed = useMemo(() => {
    let out = rows;
    const q = search.trim().toLowerCase();
    if (q && searchText) out = out.filter((r) => searchText(r).toLowerCase().includes(q));
    for (const f of filters) {
      const v = filterValues[f.id];
      if (v) out = out.filter((r) => f.predicate(r, v));
    }
    if (sort) {
      const custom = customSorts?.find((c) => c.id === sort.id);
      const col = columns.find((c) => c.id === sort.id);
      const dir = sort.dir === "asc" ? 1 : -1;
      if (custom) out = [...out].sort((a, b) => custom.compare(a, b) * dir);
      else if (col?.sortValue) {
        const sv = col.sortValue;
        out = [...out].sort((a, b) => {
          const av = sv(a);
          const bv = sv(b);
          if (av === bv) return 0;
          if (av === null || av === undefined) return 1;
          if (bv === null || bv === undefined) return -1;
          return (
            (typeof av === "number" && typeof bv === "number"
              ? av - bv
              : String(av).localeCompare(String(bv))) * dir
          );
        });
      }
    }
    return out;
  }, [rows, search, searchText, filters, filterValues, sort, columns, customSorts]);

  useEffect(() => setPage(0), [search, filterValues, sort]);

  const pageCount = Math.max(1, Math.ceil(processed.length / rowsPerPage));
  const visible = processed.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const toggleSort = (id: string) => {
    setSort((s) =>
      s?.id === id ? { id, dir: s.dir === "asc" ? "desc" : "asc" } : { id, dir: "asc" },
    );
  };

  useEffect(() => {
    if (page >= pageCount) setPage(pageCount - 1);
  }, [page, pageCount]);

  const exportCsv = () => {
    const cols = columns.filter((c) => c.csv);
    downloadCsv(
      `${exportName ?? "export"}-${new Date().toISOString().slice(0, 10)}`,
      toCsv(
        processed,
        cols.map((c) => ({ header: c.header, value: c.csv! })),
      ),
    );
    toast.success(`Exported ${processed.length} record${processed.length === 1 ? "" : "s"}`);
  };

  const saveView = async () => {
    try {
      await saved.save.mutateAsync({ sort, filters: filterValues });
      toast.success("View saved. It will load next time you open this page.");
    } catch {
      toast.error("Could not save the view.");
    }
  };

  const resetView = async () => {
    setSort(defaultSort);
    setFilterValues({});
    setSearch("");
    if (saved.isSaved) await saved.save.mutateAsync(null).catch(() => undefined);
  };

  const hasActions = Boolean(rowActions);

  return (
    <div className="surface-card overflow-hidden">
      <div className="flex min-w-0 flex-col gap-3 border-b p-3 2xl:flex-row 2xl:items-center">
        {searchText && (
          <div className="relative w-full min-w-0 2xl:max-w-xs">
            <Search
              className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="pl-8"
              aria-label="Search this list"
            />
          </div>
        )}
        <div className="grid min-w-0 grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {filters.map((f) => (
            <NativeSelect
              key={f.id}
              aria-label={f.label}
              value={filterValues[f.id] ?? ""}
              onChange={(e) => setFilterValues((v) => ({ ...v, [f.id]: e.target.value }))}
              className="h-9 w-full min-w-0 sm:w-auto sm:min-w-36"
            >
              <option value="">{f.label}: All</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </NativeSelect>
          ))}
          {customSorts && customSorts.length > 0 && (
            <NativeSelect
              aria-label="Sort by"
              value={sort?.id ?? ""}
              onChange={(e) => {
                const id = e.target.value;
                setSort(id ? { id, dir: "asc" } : undefined);
              }}
              className="h-9 w-full min-w-0 sm:w-auto sm:min-w-36"
            >
              {customSorts.map((c) => (
                <option key={c.id} value={c.id}>
                  Sort: {c.label}
                </option>
              ))}
              {columns
                .filter((c) => c.sortValue)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    Sort: {c.header}
                  </option>
                ))}
            </NativeSelect>
          )}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 2xl:ml-auto">
          {toolbar}
          {viewKey && (
            <>
              <Button variant="ghost" size="sm" onClick={saveView} disabled={saved.save.isPending}>
                <Save /> Save view
              </Button>
              <Button variant="ghost" size="sm" onClick={resetView}>
                <RotateCcw /> Reset
              </Button>
            </>
          )}
          {exportName && (
            <Button
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={processed.length === 0}
            >
              <Download /> Export CSV
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : isLoading ? (
        <div className="space-y-2 p-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : processed.length === 0 ? (
        rows.length === 0 ? (
          <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
        ) : (
          <EmptyState
            title="No matching records"
            description="Try a different search or clear the filters."
          />
        )
      ) : (
        <>
          <div className="max-h-[min(70vh,48rem)] min-w-0 overflow-auto overscroll-contain">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  {columns.map((c) => (
                    <TableHead
                      key={c.id}
                      className={cn(
                        "whitespace-nowrap text-xs uppercase tracking-wide",
                        c.hideOnMobile && "hidden md:table-cell",
                        c.className,
                      )}
                    >
                      {c.sortValue ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(c.id)}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                          aria-label={`Sort by ${c.header}`}
                        >
                          {c.header}
                          {sort?.id === c.id ? (
                            sort.dir === "asc" ? (
                              <ArrowUp className="size-3" />
                            ) : (
                              <ArrowDown className="size-3" />
                            )
                          ) : (
                            <ArrowUpDown className="size-3 opacity-40" />
                          )}
                        </button>
                      ) : (
                        c.header
                      )}
                    </TableHead>
                  ))}
                  {hasActions && (
                    <TableHead className="w-10">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((row) => (
                  <TableRow
                    key={rowKey(row)}
                    className={cn(onRowClick && "cursor-pointer", rowClassName?.(row))}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {columns.map((c) => (
                      <TableCell
                        key={c.id}
                        className={cn(
                          "align-top",
                          c.hideOnMobile && "hidden md:table-cell",
                          c.className,
                        )}
                      >
                        {c.cell(row)}
                      </TableCell>
                    ))}
                    {hasActions && (
                      <TableCell
                        className="min-w-24 align-top"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {rowActions!(row)}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="flex flex-col gap-2 border-t px-3 py-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              <span>
                {processed.length === 0
                  ? "0 records"
                  : `${page * rowsPerPage + 1}–${Math.min((page + 1) * rowsPerPage, processed.length)} of ${processed.length}`}
                {processed.length !== rows.length && ` (filtered from ${rows.length})`}
              </span>
              <label className="flex items-center gap-1.5">
                Rows
                <NativeSelect
                  aria-label="Rows per page"
                  value={String(rowsPerPage)}
                  onChange={(event) => {
                    setRowsPerPage(Number(event.target.value));
                    setPage(0);
                  }}
                  className="h-8 min-w-16 px-2"
                >
                  {[10, 20, 50, 100].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </NativeSelect>
              </label>
            </div>
            <div className="flex items-center justify-between gap-1 sm:justify-end">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setPage((p) => p - 1)}
                disabled={page === 0}
                aria-label="Previous page"
              >
                <ChevronLeft />
              </Button>
              <span className="tabular">
                Page {page + 1} of {pageCount}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= pageCount - 1}
                aria-label="Next page"
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
