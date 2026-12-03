import { createServerFn } from "@tanstack/react-start";
import type { ErpRecord, ProjectComment } from "@/lib/record-store";
import type { Json } from "@/integrations/supabase/types";

export type DemoSnapshot = {
  recordsByModule: Record<string, ErpRecord[]>;
  projectCommentsById: Record<string, ProjectComment[]>;
};

export const loadDemoSnapshot = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("pureflex_demo_state")
    .select("state")
    .eq("id", "global")
    .single();
  if (error) throw new Error(`Could not load demo data from Supabase: ${error.message}`);
  if (!isDemoSnapshot(data.state)) {
    throw new Error("The Supabase demo data has an invalid format.");
  }
  return data.state;
});

export const saveDemoSnapshot = createServerFn({ method: "POST" })
  .validator((input: unknown): DemoSnapshot => {
    if (!isDemoSnapshot(input)) {
      throw new Error("The Supabase demo record snapshot has an invalid format.");
    }
    return input;
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.rpc("replace_pureflex_demo_records", {
      p_records: data.recordsByModule,
      p_comments: data.projectCommentsById,
    });
    if (error) throw new Error(`Could not save demo data to Supabase: ${error.message}`);
    return { ok: true };
  });

export const loadDemoPreference = createServerFn({ method: "GET" })
  .validator((input: unknown): { key: string } => {
    if (!isObject(input) || !isPreferenceKey(input["key"])) {
      throw new Error("The demo preference key is invalid.");
    }
    return { key: input["key"] };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("pureflex_demo_state")
      .select("state")
      .eq("id", "global")
      .single();
    if (error) throw new Error(`Could not load demo preference from Supabase: ${error.message}`);
    if (!isObject(row.state)) {
      throw new Error("The Supabase demo data has an invalid format.");
    }
    const preferences = row.state["preferences"];
    if (preferences === undefined) return null;
    if (!isObject(preferences)) {
      throw new Error("The Supabase demo preferences have an invalid format.");
    }
    const value = preferences[data.key];
    return value === undefined ? null : JSON.stringify(value);
  });

export const saveDemoPreference = createServerFn({ method: "POST" })
  .validator((input: unknown): { key: string; payload: string | null } => {
    if (!isObject(input) || !isPreferenceKey(input["key"])) {
      throw new Error("The demo preference key is invalid.");
    }
    const payload = input["payload"];
    if (payload !== null && !isJsonString(payload)) {
      throw new Error("The demo preference value has an invalid format.");
    }
    return { key: input["key"], payload };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const payload: Json | null = data.payload === null ? null : JSON.parse(data.payload);
    const { error } = await supabaseAdmin.rpc("set_pureflex_demo_preference", {
      p_key: data.key,
      p_payload: payload,
    });
    if (error) throw new Error(`Could not save demo preference to Supabase: ${error.message}`);
    return { ok: true };
  });

function isDemoSnapshot(value: unknown): value is DemoSnapshot {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  const records = candidate["recordsByModule"];
  const comments = candidate["projectCommentsById"];
  return isRecordMap(records) && isCommentMap(comments);
}

function isRecordMap(value: unknown): value is Record<string, ErpRecord[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every(
    (records) => Array.isArray(records) && records.every(isErpRecord),
  );
}

function isCommentMap(value: unknown): value is Record<string, ProjectComment[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every(
    (comments) => Array.isArray(comments) && comments.every(isProjectComment),
  );
}

function isErpRecord(value: unknown): value is ErpRecord {
  if (!isObject(value)) return false;
  return (
    typeof value["id"] === "string" &&
    typeof value["reference"] === "string" &&
    typeof value["title"] === "string" &&
    typeof value["counterparty"] === "string" &&
    typeof value["project"] === "string" &&
    typeof value["date"] === "string" &&
    typeof value["dueDate"] === "string" &&
    typeof value["amount"] === "number" &&
    typeof value["currency"] === "string" &&
    typeof value["status"] === "string" &&
    typeof value["owner"] === "string" &&
    typeof value["description"] === "string" &&
    typeof value["category"] === "string" &&
    typeof value["isRead"] === "boolean" &&
    typeof value["archived"] === "boolean" &&
    typeof value["createdAt"] === "string" &&
    typeof value["updatedAt"] === "string" &&
    Array.isArray(value["history"])
  );
}

function isProjectComment(value: unknown): value is ProjectComment {
  if (!isObject(value)) return false;
  return (
    typeof value["id"] === "string" &&
    typeof value["projectId"] === "string" &&
    typeof value["body"] === "string" &&
    typeof value["stage"] === "string" &&
    typeof value["actor"] === "string" &&
    typeof value["createdAt"] === "string"
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isPreferenceKey(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 256;
}

function isJsonString(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}
