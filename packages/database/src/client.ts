import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema.js";

let pooledDatabase: NodePgDatabase<typeof schema> | undefined;
let workerDatabase: NodePgDatabase<typeof schema> | undefined;
let pooledPool: Pool | undefined;
let workerPool: Pool | undefined;

export function getDatabase(connection: "pooled" | "direct" = "pooled"): NodePgDatabase<typeof schema> {
  const url = connection === "pooled" ? process.env.DATABASE_URL : process.env.DATABASE_DIRECT_URL;
  if (!url) throw new Error(`${connection === "pooled" ? "DATABASE_URL" : "DATABASE_DIRECT_URL"} is not configured`);

  const cached = connection === "pooled" ? pooledDatabase : workerDatabase;
  if (cached) return cached;

  const pool = new Pool({ connectionString: url, max: connection === "pooled" ? 10 : 2 });
  const database = drizzle(pool, { schema });
  if (connection === "pooled") pooledDatabase = database;
  else workerDatabase = database;
  if (connection === "pooled") pooledPool = pool;
  else workerPool = pool;
  return database;
}

export async function closeDatabase(): Promise<void> {
  const pools = [pooledPool, workerPool].filter((pool): pool is Pool => pool !== undefined);
  pooledDatabase = undefined;
  workerDatabase = undefined;
  pooledPool = undefined;
  workerPool = undefined;
  await Promise.all(pools.map((pool) => pool.end()));
}
