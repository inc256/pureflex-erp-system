import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Building2, FolderKanban, Search, TriangleAlert, Truck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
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

type Hit = { id: string; label: string; sub?: string | null; to: string };

function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Strip characters that would break PostgREST `or()` filters. */
function sanitize(q: string) {
  return q.replace(/[%,()*\\]/g, " ").trim();
}

export function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const q = sanitize(useDebounced(term));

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

  const results = useQuery({
    queryKey: ["global-search", q],
    enabled: open && q.length >= 2,
    staleTime: 30_000,
    queryFn: async () => {
      const like = `%${q}%`;
      const [projects, customers, suppliers, issues] = await Promise.all([
        supabase.from("projects").select("id, reference, name").or(`name.ilike.${like},reference.ilike.${like}`).limit(6),
        supabase.from("customers").select("id, reference, name").or(`name.ilike.${like},reference.ilike.${like}`).limit(6),
        supabase.from("suppliers").select("id, reference, name").or(`name.ilike.${like},reference.ilike.${like}`).limit(6),
        supabase.from("project_issues").select("id, reference, title, project_id").or(`title.ilike.${like},reference.ilike.${like}`).limit(6),
      ]);
      const groups: { label: string; icon: typeof Search; hits: Hit[] }[] = [
        {
          label: "Projects",
          icon: FolderKanban,
          hits: (projects.data ?? []).map((p) => ({ id: p.id, label: p.name, sub: p.reference, to: `/projects/${p.id}` })),
        },
        {
          label: "Customers",
          icon: Building2,
          hits: (customers.data ?? []).map((c) => ({ id: c.id, label: c.name, sub: c.reference, to: `/customers/${c.id}` })),
        },
        {
          label: "Suppliers",
          icon: Truck,
          hits: (suppliers.data ?? []).map((s) => ({ id: s.id, label: s.name, sub: s.reference, to: `/suppliers/${s.id}` })),
        },
        {
          label: "Project issues",
          icon: TriangleAlert,
          hits: (issues.data ?? []).map((i) => ({ id: i.id, label: i.title, sub: i.reference, to: `/projects/${i.project_id}?tab=issues` })),
        },
      ];
      return groups.filter((g) => g.hits.length);
    },
  });

  const pages = term.trim()
    ? ALL_NAV_ITEMS.filter((i) => i.title.toLowerCase().includes(term.trim().toLowerCase())).slice(0, 5)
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
        className="h-9 w-full justify-start gap-2 text-muted-foreground sm:w-72"
        aria-label="Search records"
      >
        <Search />
        <span className="flex-1 text-left">Search projects, customers…</span>
        <kbd className="hidden rounded border bg-muted px-1.5 font-mono text-[10px] sm:inline">Ctrl K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Search by name or reference…" value={term} onValueChange={setTerm} />
        <CommandList>
          {q.length < 2 && pages.length === 0 && (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">Type at least 2 characters to search.</div>
          )}
          {q.length >= 2 && results.isFetching && !results.data && (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">Searching…</div>
          )}
          {q.length >= 2 && results.error && (
            <div className="px-4 py-6 text-center text-sm text-primary">Search failed. Please try again.</div>
          )}
          {q.length >= 2 && results.data && <CommandEmpty>No matching records.</CommandEmpty>}
          {pages.length > 0 && (
            <CommandGroup heading="Go to">
              {pages.map((p) => (
                <CommandItem key={p.url} value={`page ${p.title}`} onSelect={() => go(p.url)}>
                  <p.icon /> {p.title}
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {results.data?.map((g) => (
            <CommandGroup key={g.label} heading={g.label}>
              {g.hits.map((h) => (
                <CommandItem key={h.id} value={`${g.label} ${h.label} ${h.sub ?? ""} ${h.id}`} onSelect={() => go(h.to)}>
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
