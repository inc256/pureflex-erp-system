import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { loadSqlitePreference, saveSqlitePreference } from "@/lib/sqlite.functions";

/** UI preferences persisted in the local SQLite database. */
export function usePreference<T>(key: string, fallback: T) {
  const qc = useQueryClient();
  const queryKey = ["preference", key];
  const storageKey = `pureflex-preference:local-user:${key}`;

  const query = useQuery({
    queryKey,
    enabled: typeof window !== "undefined",
    queryFn: async () => {
      const raw = await loadSqlitePreference({ data: { key: storageKey } });
      return raw ? (JSON.parse(raw) as T) : null;
    },
  });

  const save = useMutation({
    mutationFn: async (value: T | null) => {
      const payload = value === null ? null : JSON.stringify(value);
      if (payload === undefined) {
        throw new Error("The preference value cannot be serialized.");
      }
      await saveSqlitePreference({ data: { key: storageKey, payload } });
      return value;
    },
    onSuccess: (value) => qc.setQueryData(queryKey, value),
    onError: (error) => {
      toast.error("Could not save your preference.", {
        description: error instanceof Error ? error.message : "The SQLite save failed.",
      });
    },
  });

  useEffect(() => {
    if (!query.error) return;
    toast.error("Could not load your preference.", {
      description: query.error instanceof Error ? query.error.message : "The SQLite read failed.",
    });
  }, [query.error]);

  return {
    value: (query.data ?? fallback) as T,
    isSaved: query.data !== null && query.data !== undefined,
    isLoading: query.isLoading,
    save,
  };
}
