import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "drizzle-kit";

const localEnvPath = fileURLToPath(new URL("../../.env.local", import.meta.url));
if (existsSync(localEnvPath)) process.loadEnvFile(localEnvPath);

export default defineConfig({
  schema: "./src/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_DIRECT_URL ?? "postgres://placeholder:placeholder@localhost:5432/placeholder",
  },
});
