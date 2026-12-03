import { createClient } from "@supabase/supabase-js";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";

const supabaseUrl = process.env["SUPABASE_URL"];
const serviceRoleKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before running this migration.");
}

const sqlitePath = resolve(process.env["PUREFLEX_SQLITE_PATH"] ?? "data/pureflex.sqlite");
const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });

try {
  const recordsByModule = {};
  for (const row of sqlite
    .prepare("SELECT module_key, payload FROM erp_records ORDER BY module_key, position")
    .all()) {
    (recordsByModule[row.module_key] ??= []).push(JSON.parse(row.payload));
  }

  const projectCommentsById = {};
  for (const row of sqlite
    .prepare("SELECT project_id, payload FROM project_comments ORDER BY project_id")
    .all()) {
    projectCommentsById[row.project_id] = JSON.parse(row.payload);
  }

  const preferences = {};
  for (const row of sqlite
    .prepare("SELECT preference_key, payload FROM app_preferences ORDER BY preference_key")
    .all()) {
    preferences[row.preference_key] = JSON.parse(row.payload);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: current, error: readError } = await supabase
    .from("pureflex_demo_state")
    .select("state")
    .eq("id", "global")
    .single();
  if (readError) {
    throw new Error(`Could not read the Supabase demo state: ${readError.message}`);
  }

  if (hasExistingData(current.state)) {
    throw new Error("The Supabase demo state is not empty; refusing to overwrite it.");
  }

  const state = { recordsByModule, projectCommentsById, preferences };
  const { error: writeError } = await supabase.rpc("replace_pureflex_demo_state", {
    p_state: state,
  });
  if (writeError) {
    throw new Error(`Could not transfer the SQLite data to Supabase: ${writeError.message}`);
  }

  console.log(
    `Transferred ${countRecords(recordsByModule)} records, ${countComments(projectCommentsById)} comments, and ${Object.keys(preferences).length} preferences.`,
  );
} finally {
  sqlite.close();
}

function hasExistingData(state) {
  return (
    hasValues(state.recordsByModule) ||
    hasValues(state.projectCommentsById) ||
    hasValues(state.preferences)
  );
}

function hasValues(value) {
  return (
    value &&
    typeof value === "object" &&
    Object.values(value).some((entry) => (Array.isArray(entry) ? entry.length > 0 : true))
  );
}

function countRecords(recordsByModule) {
  return Object.values(recordsByModule).reduce((total, records) => total + records.length, 0);
}

function countComments(commentsByProject) {
  return Object.values(commentsByProject).reduce((total, comments) => total + comments.length, 0);
}
