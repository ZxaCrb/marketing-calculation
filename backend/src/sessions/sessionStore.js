import { nanoid } from 'nanoid';
import { APP_TABLE_NAMES, ensureConversationTables } from '../db/appSchema.js';
import { getConnection } from '../db/mysql.js';
import { quoteIdentifier } from '../db/tableUtils.js';

const CONVERSATION_TABLE = APP_TABLE_NAMES.conversations;
const MESSAGE_TABLE = APP_TABLE_NAMES.messages;
const ARTIFACT_TABLE = APP_TABLE_NAMES.artifacts;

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

function toIsoString(value) {
  if (!value) return new Date().toISOString();
  if (value instanceof Date) return value.toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

function normalizeMessage(message) {
  return {
    id: message?.id === undefined || message?.id === null ? null : Number(message.id),
    role: String(message?.role || 'assistant'),
    content: String(message?.content || ''),
    metadata: message?.metadata && typeof message.metadata === 'object' ? message.metadata : null,
    createdAt: toIsoString(message?.createdAt)
  };
}

function deriveTitle(session) {
  if (session.title) return session.title;
  const firstUserMessage = (session.messages || []).find((message) => message?.role === 'user' && message?.content);
  const title = String(firstUserMessage?.content || '').replace(/\s+/g, ' ').trim();
  return title ? (title.length > 60 ? `${title.slice(0, 60)}...` : title) : null;
}

function normalizeLimit(value, fallback = 50, max = 200) {
  const limit = Number(value);
  if (!Number.isFinite(limit) || limit <= 0) return fallback;
  return Math.min(Math.floor(limit), max);
}

async function ensureSessionTables(conn) {
  if (tablesReady) return;
  await ensureConversationTables(conn);
  tablesReady = true;
}

function mapSessionRow(row, messages = []) {
  if (!row) return null;
  const activeFunction = row.activeFunctionCode
    ? {
        function_code: row.activeFunctionCode,
        function_name: row.activeFunctionName || row.activeFunctionCode
      }
    : null;

  return {
    id: row.id,
    username: row.username,
    activePermission: parseJson(row.activePermissionJson),
    activeFunction,
    messages,
    title: row.title || null,
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt)
  };
}

function mapConversationSummary(row) {
  const firstUserMessage = String(row.firstUserMessage || '').replace(/\s+/g, ' ').trim();
  const title =
    row.title || (firstUserMessage ? (firstUserMessage.length > 60 ? `${firstUserMessage.slice(0, 60)}...` : firstUserMessage) : 'New chat');
  return {
    id: row.id,
    username: row.username,
    title,
    active_function: row.activeFunctionCode
      ? {
          function_code: row.activeFunctionCode,
          function_name: row.activeFunctionName || row.activeFunctionCode
        }
      : null,
    message_count: Number(row.messageCount || 0),
    created_at: toIsoString(row.createdAt),
    updated_at: toIsoString(row.updatedAt),
    last_message_at: row.lastMessageAt ? toIsoString(row.lastMessageAt) : null
  };
}

function mapArtifactRow(row) {
  const metadata = parseJson(row.metadataJson, {});
  return {
    id: row.id,
    messageId: row.messageId === undefined || row.messageId === null ? null : Number(row.messageId),
    skillRunId: row.skillRunId || null,
    conversationId: row.conversationId,
    skillCode: row.skillCode,
    type: row.artifactType,
    title: row.title,
    status: row.status,
    payload: parseJson(row.payloadJson, {}),
    result: parseJson(row.resultJson),
    metadata,
    missingFields: Array.isArray(metadata?.missingFields) ? metadata.missingFields : [],
    uncertainFields: Array.isArray(metadata?.uncertainFields) ? metadata.uncertainFields : [],
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt)
  };
}

async function hydrateMessageArtifacts(conn, messages) {
  const messageIds = messages.map((message) => message.id).filter(Boolean);
  const metadataArtifactIds = [
    ...new Set(
      messages
        .flatMap((message) => (Array.isArray(message.metadata?.artifacts) ? message.metadata.artifacts : []))
        .map((artifact) => artifact?.id)
        .filter(Boolean)
    )
  ];
  if (!metadataArtifactIds.length && !messageIds.length) return messages;

  const conditions = [];
  const params = [];
  if (metadataArtifactIds.length) {
    conditions.push('id IN (?)');
    params.push(metadataArtifactIds);
  }
  if (messageIds.length) {
    conditions.push('message_id IN (?)');
    params.push(messageIds);
  }

  const [rows] = await conn.query(
    `
    SELECT
      id,
      message_id AS messageId,
      skill_run_id AS skillRunId,
      conversation_id AS conversationId,
      skill_code AS skillCode,
      artifact_type AS artifactType,
      title,
      status,
      payload_json AS payloadJson,
      result_json AS resultJson,
      metadata_json AS metadataJson,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM ${quoteIdentifier(ARTIFACT_TABLE)}
    WHERE ${conditions.join(' OR ')}
    `,
    params
  );
  const artifactById = new Map(rows.map((row) => [row.id, mapArtifactRow(row)]));
  const artifactsByMessageId = new Map();
  rows.forEach((row) => {
    if (!row.messageId) return;
    const list = artifactsByMessageId.get(Number(row.messageId)) || [];
    list.push(mapArtifactRow(row));
    artifactsByMessageId.set(Number(row.messageId), list);
  });

  return messages.map((message) => {
    const metadataArtifacts = Array.isArray(message.metadata?.artifacts)
      ? message.metadata.artifacts.map((artifact) => artifactById.get(artifact?.id) || artifact)
      : [];
    const linkedArtifacts = artifactsByMessageId.get(message.id) || [];
    const artifactsByMergedId = new Map([...metadataArtifacts, ...linkedArtifacts].map((artifact) => [artifact.id, artifact]));
    if (!artifactsByMergedId.size) return message;
    return {
      ...message,
      metadata: {
        ...(message.metadata || {}),
        artifacts: [...artifactsByMergedId.values()]
      }
    };
  });
}

async function getSessionById(conn, sessionId) {
  if (!sessionId) return null;

  const [sessionRows] = await conn.query(
    `
    SELECT
      c.id,
      c.username,
      c.active_function_code AS activeFunctionCode,
      c.active_function_name AS activeFunctionName,
      c.active_permission_json AS activePermissionJson,
      c.title,
      c.created_at AS createdAt,
      c.updated_at AS updatedAt
    FROM ${quoteIdentifier(CONVERSATION_TABLE)} c
    WHERE c.id = ?
    LIMIT 1
    `,
    [sessionId]
  );

  if (!sessionRows.length) return null;

  const [messageRows] = await conn.query(
    `
    SELECT id, role, content, metadata_json AS metadataJson, created_at AS createdAt
    FROM ${quoteIdentifier(MESSAGE_TABLE)}
    WHERE conversation_id = ?
    ORDER BY created_at, id
    `,
    [sessionId]
  );

  const messages = await hydrateMessageArtifacts(
    conn,
    messageRows.map((message) => ({
      id: Number(message.id),
      role: message.role,
      content: message.content,
      metadata: parseJson(message.metadataJson),
      createdAt: toIsoString(message.createdAt)
    }))
  );

  return mapSessionRow(sessionRows[0], messages);
}

async function persistConversation(conn, session) {
  await conn.query(
    `
    INSERT INTO ${quoteIdentifier(CONVERSATION_TABLE)}
      (id, username, active_function_code, active_function_name, active_permission_json, title)
    VALUES (?, ?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      username = VALUES(username),
      active_function_code = VALUES(active_function_code),
      active_function_name = VALUES(active_function_name),
      active_permission_json = VALUES(active_permission_json),
      title = VALUES(title),
      updated_at = CURRENT_TIMESTAMP(3)
    `,
    [
      session.id,
      normalizeUsername(session.username),
      session.activeFunction?.function_code || null,
      session.activeFunction?.function_name || null,
      jsonParam(session.activePermission),
      deriveTitle(session)
    ]
  );
}

export async function createSession({ username, activePermission, activeFunction }) {
  const session = {
    id: nanoid(12),
    username: normalizeUsername(username),
    activePermission,
    activeFunction,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const conn = await getConnection();
  try {
    await ensureSessionTables(conn);
    await persistConversation(conn, session);
    return (await getSessionById(conn, session.id)) || session;
  } finally {
    await conn.end();
  }
}

export async function getSession(sessionId) {
  const conn = await getConnection();
  try {
    await ensureSessionTables(conn);
    return await getSessionById(conn, sessionId);
  } finally {
    await conn.end();
  }
}

export async function appendMessage(sessionId, message) {
  const normalizedMessage = normalizeMessage(message);
  if (!normalizedMessage.content) return null;

  const conn = await getConnection();
  try {
    await ensureSessionTables(conn);
    const [result] = await conn.query(
      `
      INSERT INTO ${quoteIdentifier(MESSAGE_TABLE)} (conversation_id, role, content, metadata_json, created_at)
      VALUES (?, ?, ?, ?, ?)
      `,
      [
        sessionId,
        normalizedMessage.role,
        normalizedMessage.content,
        jsonParam(normalizedMessage.metadata),
        new Date(normalizedMessage.createdAt)
      ]
    );

    await conn.query(
      `
      UPDATE ${quoteIdentifier(CONVERSATION_TABLE)}
      SET updated_at = CURRENT_TIMESTAMP(3)
      WHERE id = ?
      `,
      [sessionId]
    );

    return {
      ...normalizedMessage,
      id: Number(result.insertId)
    };
  } finally {
    await conn.end();
  }
}

export async function updateMessageMetadata(messageId, metadata) {
  const conn = await getConnection();
  try {
    await ensureSessionTables(conn);
    await conn.query(
      `
      UPDATE ${quoteIdentifier(MESSAGE_TABLE)}
      SET metadata_json = ?
      WHERE id = ?
      `,
      [jsonParam(metadata), messageId]
    );
  } finally {
    await conn.end();
  }
}

export async function listUserSessions({ username, limit = 50 }) {
  const normalizedUsername = normalizeUsername(username);
  if (!normalizedUsername) return [];

  const conn = await getConnection();
  try {
    await ensureSessionTables(conn);
    const [rows] = await conn.query(
      `
      SELECT
        c.id,
        c.username,
        c.title,
        c.active_function_code AS activeFunctionCode,
        c.active_function_name AS activeFunctionName,
        c.created_at AS createdAt,
        c.updated_at AS updatedAt,
        COUNT(m.id) AS messageCount,
        MAX(m.created_at) AS lastMessageAt,
        (
          SELECT fm.content
          FROM ${quoteIdentifier(MESSAGE_TABLE)} fm
          WHERE fm.conversation_id = c.id AND fm.role = 'user'
          ORDER BY fm.created_at, fm.id
          LIMIT 1
        ) AS firstUserMessage
      FROM ${quoteIdentifier(CONVERSATION_TABLE)} c
      LEFT JOIN ${quoteIdentifier(MESSAGE_TABLE)} m ON m.conversation_id = c.id
      WHERE c.username = ?
      GROUP BY c.id
      ORDER BY c.updated_at DESC
      LIMIT ?
      `,
      [normalizedUsername, normalizeLimit(limit)]
    );
    return rows.map(mapConversationSummary);
  } finally {
    await conn.end();
  }
}

export async function listAllSessions({ limit = 100 } = {}) {
  const conn = await getConnection();
  try {
    await ensureSessionTables(conn);
    const [rows] = await conn.query(
      `
      SELECT
        c.id,
        c.username,
        c.title,
        c.active_function_code AS activeFunctionCode,
        c.active_function_name AS activeFunctionName,
        c.created_at AS createdAt,
        c.updated_at AS updatedAt,
        COUNT(m.id) AS messageCount,
        MAX(m.created_at) AS lastMessageAt,
        (
          SELECT fm.content
          FROM ${quoteIdentifier(MESSAGE_TABLE)} fm
          WHERE fm.conversation_id = c.id AND fm.role = 'user'
          ORDER BY fm.created_at, fm.id
          LIMIT 1
        ) AS firstUserMessage
      FROM ${quoteIdentifier(CONVERSATION_TABLE)} c
      LEFT JOIN ${quoteIdentifier(MESSAGE_TABLE)} m ON m.conversation_id = c.id
      GROUP BY c.id
      ORDER BY c.updated_at DESC
      LIMIT ?
      `,
      [normalizeLimit(limit, 100, 500)]
    );
    return rows.map(mapConversationSummary);
  } finally {
    await conn.end();
  }
}

export async function getOrCreateSession({ sessionId, username, activePermission, activeFunction }) {
  const conn = await getConnection();
  try {
    await ensureSessionTables(conn);
    const existingSession = await getSessionById(conn, sessionId);
    if (!existingSession) {
      const session = {
        id: nanoid(12),
        username: normalizeUsername(username),
        activePermission,
        activeFunction,
        messages: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await persistConversation(conn, session);
      return (await getSessionById(conn, session.id)) || session;
    }

    const nextSession = {
      ...existingSession,
      username: username ? normalizeUsername(username) : existingSession.username,
      activePermission: activePermission || existingSession.activePermission,
      activeFunction: activeFunction || existingSession.activeFunction
    };
    await persistConversation(conn, nextSession);
    return (await getSessionById(conn, existingSession.id)) || nextSession;
  } finally {
    await conn.end();
  }
}
