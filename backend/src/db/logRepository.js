import { APP_TABLE_NAMES, ensureLogTables as ensureAppLogTables } from './appSchema.js';
import { getConnection } from './mysql.js';
import { quoteIdentifier } from './tableUtils.js';

const AUDIT_LOG_TABLE = APP_TABLE_NAMES.auditLogs;
const AI_CALL_LOG_TABLE = APP_TABLE_NAMES.aiCallLogs;

let tablesReady = false;

function jsonParam(value) {
  return value === undefined || value === null ? null : JSON.stringify(value);
}

function parseJson(value, fallback = null) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function normalizeLimit(value, fallback = 100, max = 500) {
  const limit = Number(value);
  if (!Number.isFinite(limit) || limit <= 0) return fallback;
  return Math.min(Math.floor(limit), max);
}

function toIsoString(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function truncateText(value, maxLength = 20000) {
  const text = String(value || '');
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

async function ensureLogTables(conn) {
  if (tablesReady) return;
  await ensureAppLogTables(conn);
  tablesReady = true;
}

export async function recordAuditLog({
  username = null,
  action,
  resourceType = null,
  resourceId = null,
  status = 'success',
  request = null,
  responseSummary = null,
  errorMessage = null,
  ip = null
}) {
  if (!action) return null;
  const conn = await getConnection();
  try {
    await ensureLogTables(conn);
    const [result] = await conn.query(
      `
      INSERT INTO ${quoteIdentifier(AUDIT_LOG_TABLE)}
        (username, action, resource_type, resource_id, status, request_json, response_summary_json, error_message, ip)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        username ? String(username).trim().toLowerCase() : null,
        action,
        resourceType,
        resourceId,
        status,
        jsonParam(request),
        jsonParam(responseSummary),
        errorMessage ? truncateText(errorMessage, 8000) : null,
        ip
      ]
    );
    return result.insertId;
  } finally {
    await conn.end();
  }
}

export async function recordAiCallLog({
  conversationId = null,
  username = null,
  agentName,
  model = null,
  chatId = null,
  status = 'success',
  latencyMs = null,
  requestMessages = null,
  responseContent = null,
  responseRaw = null,
  errorMessage = null
}) {
  if (!agentName) return null;
  const conn = await getConnection();
  try {
    await ensureLogTables(conn);
    const [result] = await conn.query(
      `
      INSERT INTO ${quoteIdentifier(AI_CALL_LOG_TABLE)}
        (conversation_id, username, agent_name, model, chat_id, status, latency_ms, request_messages_json, response_content, response_raw_json, error_message)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        conversationId,
        username ? String(username).trim().toLowerCase() : null,
        agentName,
        model,
        chatId,
        status,
        Number.isFinite(Number(latencyMs)) ? Math.round(Number(latencyMs)) : null,
        jsonParam(requestMessages),
        responseContent ? truncateText(responseContent) : null,
        jsonParam(responseRaw),
        errorMessage ? truncateText(errorMessage, 8000) : null
      ]
    );
    return result.insertId;
  } finally {
    await conn.end();
  }
}

export async function listAuditLogs({ limit = 100 } = {}) {
  const conn = await getConnection();
  try {
    await ensureLogTables(conn);
    const [rows] = await conn.query(
      `
      SELECT
        id,
        username,
        action,
        resource_type AS resourceType,
        resource_id AS resourceId,
        status,
        request_json AS requestJson,
        response_summary_json AS responseSummaryJson,
        error_message AS errorMessage,
        ip,
        created_at AS createdAt
      FROM ${quoteIdentifier(AUDIT_LOG_TABLE)}
      ORDER BY created_at DESC, id DESC
      LIMIT ?
      `,
      [normalizeLimit(limit)]
    );

    return rows.map((row) => ({
      id: row.id,
      username: row.username,
      action: row.action,
      resource_type: row.resourceType,
      resource_id: row.resourceId,
      status: row.status,
      request: parseJson(row.requestJson),
      response_summary: parseJson(row.responseSummaryJson),
      error_message: row.errorMessage,
      ip: row.ip,
      created_at: toIsoString(row.createdAt)
    }));
  } finally {
    await conn.end();
  }
}

export async function listAiCallLogs({ limit = 100 } = {}) {
  const conn = await getConnection();
  try {
    await ensureLogTables(conn);
    const [rows] = await conn.query(
      `
      SELECT
        id,
        conversation_id AS conversationId,
        username,
        agent_name AS agentName,
        model,
        chat_id AS chatId,
        status,
        latency_ms AS latencyMs,
        request_messages_json AS requestMessagesJson,
        response_content AS responseContent,
        response_raw_json AS responseRawJson,
        error_message AS errorMessage,
        created_at AS createdAt
      FROM ${quoteIdentifier(AI_CALL_LOG_TABLE)}
      ORDER BY created_at DESC, id DESC
      LIMIT ?
      `,
      [normalizeLimit(limit)]
    );

    return rows.map((row) => ({
      id: row.id,
      conversation_id: row.conversationId,
      username: row.username,
      agent_name: row.agentName,
      model: row.model,
      chat_id: row.chatId,
      status: row.status,
      latency_ms: row.latencyMs,
      request_messages: parseJson(row.requestMessagesJson, []),
      response_content: row.responseContent,
      response_raw: parseJson(row.responseRawJson),
      error_message: row.errorMessage,
      created_at: toIsoString(row.createdAt)
    }));
  } finally {
    await conn.end();
  }
}
