import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { ConflictError } from "@/lib/errors";

export type PartyKind = "customer" | "supplier";
export type Party = Database["public"]["Tables"]["customers"]["Row"];
export type FieldDefinition = Database["public"]["Tables"]["party_field_definitions"]["Row"];

export const PARTY_META: Record<
  PartyKind,
  {
    table: "customers" | "suppliers";
    singular: string;
    plural: string;
    path: "/customers" | "/suppliers";
  }
> = {
  customer: { table: "customers", singular: "Customer", plural: "Customers", path: "/customers" },
  supplier: { table: "suppliers", singular: "Supplier", plural: "Suppliers", path: "/suppliers" },
};

export const partyKeys = {
  list: (kind: PartyKind) => ["parties", kind, "list"] as const,
  detail: (kind: PartyKind, id: string) => ["parties", kind, "detail", id] as const,
  fields: (kind: PartyKind) => ["parties", kind, "fields"] as const,
};

export const partiesQuery = (kind: PartyKind) =>
  queryOptions({
    queryKey: partyKeys.list(kind),
    queryFn: async () => {
      const { data, error } = await supabase
        .from(PARTY_META[kind].table)
        .select("*")
        .order("name")
        .limit(1000);
      if (error) throw error;
      return data as Party[];
    },
  });

export const partyQuery = (kind: PartyKind, id: string) =>
  queryOptions({
    queryKey: partyKeys.detail(kind, id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from(PARTY_META[kind].table)
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data as Party | null;
    },
  });

export const fieldDefinitionsQuery = (kind: PartyKind) =>
  queryOptions({
    queryKey: partyKeys.fields(kind),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("party_field_definitions")
        .select("*")
        .eq("entity", kind)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

export type PartyInput = {
  name: string;
  contact_person: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  tin: string | null;
  notes: string | null;
  custom_fields: Record<string, string>;
};

export async function findSimilarParties(kind: PartyKind, name: string, excludeId?: string) {
  const term = name.trim();
  if (term.length < 3) return [];
  const { data, error } = await supabase
    .from(PARTY_META[kind].table)
    .select("id, name, reference, email")
    .ilike("name", `%${term.replace(/[%_]/g, "")}%`)
    .limit(5);
  if (error) return [];
  return (data ?? []).filter((d) => d.id !== excludeId);
}

export async function createParty(kind: PartyKind, input: PartyInput) {
  const { data, error } = await supabase
    .from(PARTY_META[kind].table)
    .insert({ ...input, custom_fields: input.custom_fields as Json })
    .select("id, name, reference")
    .single();
  if (error) throw error;
  return data;
}

export async function updateParty(
  kind: PartyKind,
  id: string,
  version: number,
  input: Partial<PartyInput> & { is_archived?: boolean; archive_reason?: string | null },
) {
  const payload = {
    ...input,
    ...(input.custom_fields ? { custom_fields: input.custom_fields as Json } : {}),
  };
  const { data, error } = await supabase
    .from(PARTY_META[kind].table)
    .update(payload)
    .eq("id", id)
    .eq("version", version)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) throw new ConflictError();
}
