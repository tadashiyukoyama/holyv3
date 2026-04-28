import "dotenv/config";
import { createConnection } from "mysql2/promise";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required.");
}

async function getColumnSet(connection, tableName) {
  const [rows] = await connection.query(
    `
      select column_name
      from information_schema.columns
      where table_schema = database() and table_name = ?
    `,
    [tableName]
  );
  return new Set(rows.map(row => String(row.column_name).toLowerCase()));
}

async function getIndexSet(connection, tableName) {
  const [rows] = await connection.query(
    `
      select distinct index_name
      from information_schema.statistics
      where table_schema = database() and table_name = ?
    `,
    [tableName]
  );
  return new Set(rows.map(row => String(row.index_name).toLowerCase()));
}

async function addColumnIfMissing(connection, tableName, columnName, sql, appliedChanges) {
  const columns = await getColumnSet(connection, tableName);
  if (columns.has(columnName)) {
    return false;
  }

  try {
    await connection.query(sql);
    appliedChanges.push(`${tableName}.${columnName}`);
    return true;
  } catch (error) {
    if (error?.code === "ER_DUP_FIELDNAME") {
      return false;
    }
    throw error;
  }
}

async function addIndexIfMissing(connection, tableName, indexName, sql, appliedChanges) {
  const indexes = await getIndexSet(connection, tableName);
  if (indexes.has(indexName)) {
    return false;
  }

  try {
    await connection.query(sql);
    appliedChanges.push(indexName);
    return true;
  } catch (error) {
    if (error?.code === "ER_DUP_KEYNAME" || error?.code === "ER_DUP_KEY") {
      return false;
    }
    throw error;
  }
}

async function main() {
  const connection = await createConnection(databaseUrl);

  try {
    const appliedChanges = [];

    await addColumnIfMissing(connection, "customers", "company", "alter table customers add column company varchar(255) null after name", appliedChanges);
    await addColumnIfMissing(connection, "customers", "history_summary", "alter table customers add column history_summary text null after notes", appliedChanges);
    await addColumnIfMissing(connection, "customers", "last_contact_at", "alter table customers add column last_contact_at timestamp null after updated_at", appliedChanges);
    await addColumnIfMissing(connection, "customers", "last_channel", "alter table customers add column last_channel varchar(32) null after last_contact_at", appliedChanges);
    await addColumnIfMissing(connection, "customers", "last_sector", "alter table customers add column last_sector varchar(32) null after last_channel", appliedChanges);

    await addIndexIfMissing(connection, "customers", "customers_company_idx", "create index customers_company_idx on customers (company)", appliedChanges);
    await addIndexIfMissing(connection, "customers", "customers_last_contact_idx", "create index customers_last_contact_idx on customers (last_contact_at)", appliedChanges);

    await addColumnIfMissing(connection, "messaging_conversations", "service_sector", "alter table messaging_conversations add column service_sector varchar(32) null after status", appliedChanges);
    await addColumnIfMissing(connection, "messaging_conversations", "priority", "alter table messaging_conversations add column priority varchar(16) not null default 'normal' after service_sector", appliedChanges);

    await addIndexIfMissing(connection, "messaging_conversations", "messaging_conversations_service_sector_idx", "create index messaging_conversations_service_sector_idx on messaging_conversations (service_sector)", appliedChanges);

    if (appliedChanges.length) {
      console.log(`Runtime schema updated: ${appliedChanges.join(", ")}`);
    } else {
      console.log("Runtime schema already up to date.");
    }
  } finally {
    await connection.end();
  }
}

main().catch(error => {
  console.error("ensure_runtime_schema_failed", error);
  process.exit(1);
});
