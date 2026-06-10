import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { env } from "../env";
import * as schema from "./schema/index";

/**
 * Single shared connection pool + Drizzle instance.
 * `casing: "snake_case"` lets us write camelCase in TS while the DB uses
 * snake_case columns (matching the explicit column names in the schema).
 */
export const pool = new pg.Pool({ connectionString: env.DATABASE_URL });

export const db = drizzle(pool, { schema, casing: "snake_case" });

export type Db = typeof db;
export { schema };
