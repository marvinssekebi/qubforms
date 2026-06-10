import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { db, pool } from "./client";

/**
 * Apply all generated migrations. We ensure the `citext` extension exists
 * first, because the users/email columns depend on it and drizzle-kit does
 * not emit extension DDL.
 */
async function main() {
  await db.execute(sql`CREATE EXTENSION IF NOT EXISTS citext;`);
  await migrate(db, { migrationsFolder: "./drizzle" });
  // eslint-disable-next-line no-console
  console.log("✅ Migrations applied.");
  await pool.end();
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
