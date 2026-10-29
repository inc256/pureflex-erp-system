import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Building2, FolderKanban, Search, TriangleAlert, Truck } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { ALL_NAV_ITEMS } from "@/lib/navigation";
import { DEMO_MODULES, getDemoRecords } from "@/lib/demo-store";

type Hit = { id: string; label: string; sub?: string | null; to: string };

function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const q = useDebounced(term).trim().toLowerCase();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results =
    open && q.length >= 2
      ? DEMO_MODULES.filter((module) => module.key !== "receipts")
          .map((module) => ({
            label: module.title,
            icon:
              module.key === "customers"
                ? Building2
                : module.key === "suppliers"
                  ? Truck
                  : module.key === "issues"
                    ? TriangleAlert
                    : FolderKanban,
            hits: getDemoRecords(module.key)
              .filter((record) => !record.archived)
              .filter((record) =>
                [record.title, record.reference, record.counterparty, record.description]
                  .join(" ")
                  .toLowerCase()
                  .includes(q),
              )
              .slice(0, 5)
              .map((record) => ({
                id: record.id,
                label: record.title,
                sub: record.reference,
                to: `/${module.key}`,
              })),
          }))
          .filter((group) => group.hits.length)
      : [];

  const pages = term.trim()
    ? ALL_NAV_ITEMS.filter((i) => i.title.toLowerCase().includes(term.trim().toLowerCase())).slice(
        0,
        5,
      )
    : [];

  const go = (to: string) => {
    setOpen(false);
    setTerm("");
    router.history.push(to);
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="h-9 w-9 shrink-0 justify-center gap-2 px-0 text-muted-foreground sm:w-64 sm:justify-start sm:px-3"
        aria-label="Search records"
      >
        <Search className="shrink-0" />
        <span className="hidden min-w-0 flex-1 truncate text-left sm:inline">
          Search projects, customers…
        </span>
        <kbd className="hidden rounded border bg-muted px-1.5 font-mono text-[10px] sm:inline">
          Ctrl K
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search by name or reference…"
          value={term}
          onValueChange={setTerm}
        />
        <CommandList>
          {q.length < 2 && pages.length === 0 && (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              Type at least 2 characters to search.
            </div>
          )}
          {q.length >= 2 && results.length === 0 && (
            <CommandEmpty>No matching records.</CommandEmpty>
          )}
          {pages.length > 0 && (
            <CommandGroup heading="Go to">
              {pages.map((p) => (
                <CommandItem key={p.url} value={`page ${p.title}`} onSelect={() => go(p.url)}>
                  <p.icon /> {p.title}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {results.map((g) => (
            <CommandGroup key={g.label} heading={g.label}>
              {g.hits.map((h) => (
                <CommandItem
                  key={h.id}
                  value={`${g.label} ${h.label} ${h.sub ?? ""} ${h.id}`}
                  onSelect={() => go(h.to)}
                >
                  <g.icon />
                  <span className="truncate">{h.label}</span>
                  {h.sub && <span className="ref-code ml-auto text-muted-foreground">{h.sub}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
