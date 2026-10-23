import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { useCurrentUser } from "@/lib/session";

/** Per-user persisted preference (dashboard layout, saved table views, notification settings). */
export function usePreference<T>(key: string, fallback: T) {
  const { data: me } = useCurrentUser();
  const qc = useQueryClient();
  const queryKey = ["preference", me?.id, key];

  const query = useQuery({
    queryKey,
    enabled: Boolean(me?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_preferences")
        .select("value")
        .eq("user_id", me!.id)
        .eq("pref_key", key)
        .maybeSingle();
      if (error) throw error;
      return (data?.value as T | undefined) ?? null;
    },
  });

  const save = useMutation({
    mutationFn: async (value: T | null) => {
      if (!me) throw new Error("Not signed in");
      if (value === null) {
        const { error } = await supabase
          .from("user_preferences")
          .delete()
          .eq("user_id", me.id)
          .eq("pref_key", key);
        if (error) throw error;
        return null;
      }
      const { error } = await supabase
        .from("user_preferences")
        .upsert({ user_id: me.id, pref_key: key, value: value as Json, updated_at: new Date().toISOString() });
      if (error) throw error;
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
