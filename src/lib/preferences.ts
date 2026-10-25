import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCurrentUser } from "@/lib/session";

/** Per-user UI preferences persisted locally until the backend is reconnected. */
export function usePreference<T>(key: string, fallback: T) {
  const { data: me } = useCurrentUser();
  const qc = useQueryClient();
  const queryKey = ["preference", me?.id, key];
  const storageKey = `pureflex-preference:${me?.id ?? "demo"}:${key}`;

  const query = useQuery({
    queryKey,
    enabled: Boolean(me?.id),
    queryFn: async () => {
      if (typeof window === "undefined") return null;
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as T) : null;
    },
  });

  const save = useMutation({
    mutationFn: async (value: T | null) => {
      if (!me) throw new Error("Demo user is not available.");
      if (typeof window === "undefined") throw new Error("Local preferences require a browser.");
      if (value === null) {
        window.localStorage.removeItem(storageKey);
        return null;
      }
      window.localStorage.setItem(storageKey, JSON.stringify(value));
      return value;
    },
    onSuccess: (value) => qc.setQueryData(queryKey, value),
  });

  return {
    value: (query.data ?? fallback) as T,
    isSaved: query.data !== null && query.data !== undefined,
    isLoading: query.isLoading,
    save,
  };
}
