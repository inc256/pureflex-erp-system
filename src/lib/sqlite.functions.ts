import { createServerFn } from "@tanstack/react-start";
import type { ErpRecord, ProjectComment } from "@/lib/record-store";
import type { SqliteSnapshot } from "@/lib/sqlite-store.server";

export const loadSqliteSnapshot = createServerFn({ method: "GET" }).handler(async () => {
  const { readSqliteSnapshot } = await import("@/lib/sqlite-store.server");
  return readSqliteSnapshot();
});

export const saveSqliteSnapshot = createServerFn({ method: "POST" })
  .validator((input: unknown): SqliteSnapshot => {
    if (!isSqliteSnapshot(input)) {
      throw new Error("The SQLite record snapshot has an invalid format.");
    }
    return input;
  })
  .handler(async ({ data }) => {
    const { replaceSqliteSnapshot } = await import("@/lib/sqlite-store.server");
    return replaceSqliteSnapshot(data);
  });

export const loadSqlitePreference = createServerFn({ method: "GET" })
  .validator((input: unknown): { key: string } => {
    if (!isObject(input) || !isPreferenceKey(input["key"])) {
      throw new Error("The SQLite preference key is invalid.");
    }
    return { key: input["key"] };
  })
  .handler(async ({ data }) => {
    const { readSqlitePreference } = await import("@/lib/sqlite-store.server");
    return readSqlitePreference(data.key);
  });

export const saveSqlitePreference = createServerFn({ method: "POST" })
  .validator((input: unknown): { key: string; payload: string | null } => {
    if (!isObject(input) || !isPreferenceKey(input["key"])) {
      throw new Error("The SQLite preference key is invalid.");
    }
    const payload = input["payload"];
    if (payload !== null && !isJsonString(payload)) {
      throw new Error("The SQLite preference value has an invalid format.");
    }
    return { key: input["key"], payload };
  })
  .handler(async ({ data }) => {
    const { writeSqlitePreference } = await import("@/lib/sqlite-store.server");
    return writeSqlitePreference(data.key, data.payload);
  });

function isSqliteSnapshot(value: unknown): value is SqliteSnapshot {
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
