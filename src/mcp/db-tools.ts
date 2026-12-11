import type { ReadOnlyDb, Row } from "@/mcp/read-only-db";

/** The most rows the `query` tool returns; the rest are counted, not sent. */
export const MAX_ROWS = 100;

/** Names of the tables in the public schema, sorted. */
export async function listTables(db: ReadOnlyDb): Promise<string[]> {
  const rows = await db.run<{ name: string }>(
    `SELECT table_name AS name FROM information_schema.tables
     WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
     ORDER BY table_name`,
  );
  return rows.map((r) => r.name);
}

type Column = {
  name: string;
  type: string;
  nullable: boolean;
  default: string | null;
};

// Base tables only, matching db://tables: views are left out.
const COLUMNS = `
  SELECT c.table_name AS "table", c.column_name AS name, c.data_type AS type,
         c.is_nullable = 'YES' AS nullable, c.column_default AS "default"
  FROM information_schema.columns c
  JOIN information_schema.tables t
    ON t.table_schema = c.table_schema AND t.table_name = c.table_name
  WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'`;

/** Every public table with its columns. */
export async function schema(
  db: ReadOnlyDb,
): Promise<Record<string, Column[]>> {
  const rows = await db.run<Column & { table: string }>(
    `${COLUMNS} ORDER BY c.table_name, c.ordinal_position`,
  );
  const tables: Record<string, Column[]> = {};
  for (const { table, ...column } of rows) (tables[table] ??= []).push(column);
  return tables;
}

/** One table's columns, indexes and constraints, or undefined if there is no such table. */
export async function describeTable(db: ReadOnlyDb, table: string) {
  const columns = await db.run<Column & { table: string }>(
    `${COLUMNS} AND c.table_name = $1 ORDER BY c.ordinal_position`,
    [table],
  );
  if (columns.length === 0) return undefined;
  const indexes = await db.run<{ name: string; definition: string }>(
    `SELECT indexname AS name, indexdef AS definition FROM pg_indexes
     WHERE schemaname = 'public' AND tablename = $1 ORDER BY indexname`,
    [table],
  );
  const constraints = await db.run<{ name: string; definition: string }>(
    `SELECT con.conname AS name, pg_get_constraintdef(con.oid) AS definition
     FROM pg_constraint con
     JOIN pg_class rel ON rel.oid = con.conrelid
     JOIN pg_namespace ns ON ns.oid = rel.relnamespace
     WHERE ns.nspname = 'public' AND rel.relname = $1
     ORDER BY con.conname`,
    [table],
  );
  return {
    table,
    columns: columns.map(({ name, type, nullable, default: dflt }) => ({
      name,
      type,
      nullable,
      default: dflt,
    })),
    indexes,
    constraints,
  };
}

/**
 * Runs one read-only statement and returns at most MAX_ROWS of its rows. One
 * extra row is fetched to tell whether there were more; the rest are never
 * loaded.
 */
export async function runQuery(db: ReadOnlyDb, sql: string) {
  const rows: Row[] = await db.firstRows(sql, MAX_ROWS + 1);
  return {
    rowCount: Math.min(rows.length, MAX_ROWS),
    rows: rows.slice(0, MAX_ROWS),
    truncated: rows.length > MAX_ROWS,
  };
}

/**
 * Compact JSON (fewer tokens for the calling model) that also handles bigint
 * values, which some drivers return for int8.
 */
export function toJson(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    typeof v === "bigint" ? v.toString() : v,
  );
}
