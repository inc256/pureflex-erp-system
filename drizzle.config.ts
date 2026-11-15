import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./drizzle/schema.ts",
  out: "./drizzle/sqlite-migrations",
  dbCredentials: {
    url: process.env.PUREFLEX_SQLITE_PATH ?? "./data/pureflex.sqlite",
  },
});
