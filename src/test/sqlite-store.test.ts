import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { createSqliteRepository } from "@/lib/sqlite-store.server";

describe("SQLite record repository", () => {
  it("starts empty and persists records and project comments across connections", () => {
    const directory = mkdtempSync(join(tmpdir(), "pureflex-sqlite-"));
    const databasePath = join(directory, "test.sqlite");
    let database = new DatabaseSync(databasePath);

    try {
      const repository = createSqliteRepository(database);
      expect(repository.read()).toEqual({ recordsByModule: {}, projectCommentsById: {} });

      const snapshot = {
        recordsByModule: {
          quotations: [
            {
              id: "quote-1",
              reference: "QTN-2026-001",
              title: "Test quote",
              counterparty: "Acme Ltd",
              project: "",
              date: "2026-11-15",
              dueDate: "",
              amount: 120,
              currency: "UGX",
              status: "Draft",
              owner: "",
              description: "",
              category: "",
              isRead: true,
              archived: false,
              createdAt: "2026-11-15T00:00:00.000Z",
              updatedAt: "2026-11-15T00:00:00.000Z",
              history: [],
            },
          ],
        },
        projectCommentsById: {
          "project-1": [
            {
              id: "comment-1",
              projectId: "project-1",
              body: "Reviewed",
              stage: "Planning",
              actor: "Local user",
              createdAt: "2026-11-15T00:00:00.000Z",
            },
          ],
        },
      };

      repository.replace(snapshot);
      repository.writePreference("appearance", '"dark"');
      database.close();
      database = new DatabaseSync(databasePath);
      const reopenedRepository = createSqliteRepository(database);
      expect(reopenedRepository.read()).toEqual(snapshot);
      expect(reopenedRepository.readPreference("appearance")).toBe('"dark"');

      reopenedRepository.writePreference("appearance", null);
      expect(reopenedRepository.readPreference("appearance")).toBeNull();
      reopenedRepository.replace({ recordsByModule: {}, projectCommentsById: {} });
      expect(reopenedRepository.read()).toEqual({ recordsByModule: {}, projectCommentsById: {} });
    } finally {
      database.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
