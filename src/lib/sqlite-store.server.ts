import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { ErpRecord, ProjectComment } from "@/lib/record-store";

export type SqliteSnapshot = {
  recordsByModule: Record<string, ErpRecord[]>;
  projectCommentsById: Record<string, ProjectComment[]>;
};

type StoredRecordRow = {
  module_key: string;
  payload: string;
};

type StoredCommentsRow = {
  project_id: string;
  payload: string;
};

export function createSqliteRepository(database: DatabaseSync) {
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS erp_records (
      module_key TEXT NOT NULL,
      id TEXT NOT NULL,
      position INTEGER NOT NULL,
      payload TEXT NOT NULL,
      PRIMARY KEY (module_key, id)
    );
    CREATE INDEX IF NOT EXISTS erp_records_module_position_idx
      ON erp_records (module_key, position);
    CREATE TABLE IF NOT EXISTS project_comments (
      project_id TEXT PRIMARY KEY,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_preferences (
      preference_key TEXT PRIMARY KEY,
      payload TEXT NOT NULL
    );
  `);

  const loadRecords = database.prepare(
    "SELECT module_key, payload FROM erp_records ORDER BY module_key, position",
  );
  const loadComments = database.prepare(
    "SELECT project_id, payload FROM project_comments ORDER BY project_id",
  );
  const deleteRecords = database.prepare("DELETE FROM erp_records");
  const deleteComments = database.prepare("DELETE FROM project_comments");
  const insertRecord = database.prepare(
    "INSERT INTO erp_records (module_key, id, position, payload) VALUES (?, ?, ?, ?)",
  );
  const insertComments = database.prepare(
    "INSERT INTO project_comments (project_id, payload) VALUES (?, ?)",
  );
  const loadPreference = database.prepare(
    "SELECT payload FROM app_preferences WHERE preference_key = ?",
  );
  const insertPreference = database.prepare(
    `INSERT INTO app_preferences (preference_key, payload) VALUES (?, ?)
     ON CONFLICT(preference_key) DO UPDATE SET payload = excluded.payload`,
  );
  const deletePreference = database.prepare("DELETE FROM app_preferences WHERE preference_key = ?");

  return {
    read(): SqliteSnapshot {
      const recordsByModule: Record<string, ErpRecord[]> = {};
      for (const row of loadRecords.all() as unknown as StoredRecordRow[]) {
        const record = JSON.parse(row.payload) as ErpRecord;
        (recordsByModule[row.module_key] ??= []).push(record);
      }

      const projectCommentsById: Record<string, ProjectComment[]> = {};
      for (const row of loadComments.all() as unknown as StoredCommentsRow[]) {
        projectCommentsById[row.project_id] = JSON.parse(row.payload) as ProjectComment[];
      }

      return { recordsByModule, projectCommentsById };
    },

    replace(snapshot: SqliteSnapshot) {
      database.exec("BEGIN IMMEDIATE");
      try {
        deleteRecords.run();
        deleteComments.run();

        for (const [moduleKey, records] of Object.entries(snapshot.recordsByModule)) {
          records.forEach((record, position) => {
            insertRecord.run(moduleKey, record.id, position, JSON.stringify(record));
          });
        }

        for (const [projectId, comments] of Object.entries(snapshot.projectCommentsById)) {
          insertComments.run(projectId, JSON.stringify(comments));
        }

        database.exec("COMMIT");
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },

    readPreference(key: string) {
      const row = loadPreference.get(key) as { payload: string } | undefined;
      return row?.payload ?? null;
    },

    writePreference(key: string, payload: string | null) {
      if (payload === null) {
        deletePreference.run(key);
      } else {
        insertPreference.run(key, payload);
      }
    },
  };
}

let repository: ReturnType<typeof createSqliteRepository> | undefined;

function getRepository() {
  if (repository) return repository;

  const configuredPath = process.env["PUREFLEX_SQLITE_PATH"] ?? "data/pureflex.sqlite";
  const databasePath = isAbsolute(configuredPath)
    ? configuredPath
    : resolve(process.cwd(), configuredPath);
  mkdirSync(dirname(databasePath), { recursive: true });

  const database = new DatabaseSync(databasePath);
  repository = createSqliteRepository(database);
  return repository;
}

export function readSqliteSnapshot() {
  return getRepository().read();
}

export function replaceSqliteSnapshot(snapshot: SqliteSnapshot) {
  getRepository().replace(snapshot);
  return { ok: true };
}

export function readSqlitePreference(key: string) {
  return getRepository().readPreference(key);
}

export function writeSqlitePreference(key: string, payload: string | null) {
  getRepository().writePreference(key, payload);
  return { ok: true };
}
