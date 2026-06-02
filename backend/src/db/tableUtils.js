import { config } from '../config.js';

export function quoteIdentifier(identifier) {
  if (!identifier || /[\u0000-\u001f]/u.test(identifier)) {
    const error = new Error(`Invalid database identifier: ${identifier}`);
    error.statusCode = 500;
    throw error;
  }
  return `\`${String(identifier).replace(/`/g, '``')}\``;
}

function splitQualifiedIdentifier(identifier) {
  const parts = [];
  let current = '';
  let inBacktick = false;

  for (const char of String(identifier || '').trim()) {
    if (char === '`') {
      inBacktick = !inBacktick;
      current += char;
      continue;
    }
    if (char === '.' && !inBacktick) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  if (current) parts.push(current);
  return parts;
}

function normalizeIdentifierPart(part) {
  const trimmed = String(part || '').trim();
  if (trimmed.startsWith('`') && trimmed.endsWith('`')) {
    return trimmed.slice(1, -1).replace(/``/g, '`');
  }
  return trimmed;
}

export function parseTableReference(tableName) {
  const parts = splitQualifiedIdentifier(tableName).map(normalizeIdentifierPart).filter(Boolean);
  if (parts.length < 1 || parts.length > 2) {
    const error = new Error(`Invalid table reference: ${tableName}`);
    error.statusCode = 500;
    throw error;
  }
  const [schema, table] = parts.length === 2 ? parts : [config.mysql.database, parts[0]];
  return {
    schema,
    table,
    quotedName: `${quoteIdentifier(schema)}.${quoteIdentifier(table)}`
  };
}

export async function resolveTableReference(conn, tableRef) {
  const [rows] = await conn.query(
    `
    SELECT TABLE_SCHEMA AS schemaName, TABLE_NAME AS tableName
    FROM INFORMATION_SCHEMA.TABLES
    WHERE LOWER(TABLE_SCHEMA) = LOWER(?) AND LOWER(TABLE_NAME) = LOWER(?)
    ORDER BY TABLE_SCHEMA, TABLE_NAME
    LIMIT 1
    `,
    [tableRef.schema, tableRef.table]
  );
  if (!rows.length) return tableRef;
  const resolved = {
    schema: rows[0].schemaName,
    table: rows[0].tableName
  };
  return {
    ...resolved,
    quotedName: `${quoteIdentifier(resolved.schema)}.${quoteIdentifier(resolved.table)}`
  };
}

export async function getTableColumns(conn, tableRef) {
  const [rows] = await conn.query(
    `
    SELECT COLUMN_NAME AS name, DATA_TYPE AS Type
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
    ORDER BY ORDINAL_POSITION
    `,
    [tableRef.schema, tableRef.table]
  );
  return rows;
}
