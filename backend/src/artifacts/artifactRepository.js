import { nanoid } from 'nanoid';
import { APP_TABLE_NAMES, ensureConversationTables } from '../db/appSchema.js';
import { getConnection } from '../db/mysql.js';
import { quoteIdentifier } from '../db/tableUtils.js';

const ARTIFACT_TABLE = APP_TABLE_NAMES.artifacts;

function jsonParam(value, fallback = null) {
  return JSON.stringify(value === undefined || value === null ? fallback : value);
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

function mapArtifact(row) {
  const metadata = parseJson(row.metadataJson, {});
  return {
    id: row.id,
    conversationId: row.conversationId,
    messageId: row.messageId === undefined || row.messageId === null ? null : Number(row.messageId),
    skillRunId: row.skillRunId || null,
    skillCode: row.skillCode,
    type: row.artifactType,
    title: row.title,
    status: row.status,
    payload: parseJson(row.payloadJson, {}),
    result: parseJson(row.resultJson),
    metadata,
    missingFields: Array.isArray(metadata?.missingFields) ? metadata.missingFields : [],
    uncertainFields: Array.isArray(metadata?.uncertainFields) ? metadata.uncertainFields : [],
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : row.updatedAt
  };
}

export async function createArtifacts({ conversationId, messageId = null, skillRunId = null, skillCode, artifacts = [] }) {
  if (!artifacts.length) return [];

  const rows = artifacts.map((artifact) => ({
    id: artifact.id || nanoid(12),
    conversationId,
    messageId,
    skillRunId,
    skillCode,
    artifactType: artifact.type,
    title: artifact.title || null,
    status: artifact.status || 'draft',
    payload: artifact.payload || {},
    result: artifact.result || null,
    metadata: artifact.metadata || {}
  }));

  const conn = await getConnection();
  try {
    await ensureConversationTables(conn);
    await conn.query(
      `
      INSERT INTO ${quoteIdentifier(ARTIFACT_TABLE)}
        (id, conversation_id, message_id, skill_run_id, skill_code, artifact_type, title, status, payload_json, result_json, metadata_json)
      VALUES ?
      `,
      [
        rows.map((row) => [
          row.id,
          row.conversationId,
          row.messageId,
          row.skillRunId,
          row.skillCode,
          row.artifactType,
          row.title,
          row.status,
          jsonParam(row.payload, {}),
          jsonParam(row.result),
          jsonParam(row.metadata, {})
        ])
      ]
    );

    return rows.map((row) => ({
      id: row.id,
      conversationId: row.conversationId,
      messageId: row.messageId,
      skillRunId: row.skillRunId,
      skillCode: row.skillCode,
      type: row.artifactType,
      title: row.title,
      status: row.status,
      payload: row.payload,
      result: row.result,
      metadata: row.metadata,
      missingFields: Array.isArray(row.metadata?.missingFields) ? row.metadata.missingFields : [],
      uncertainFields: Array.isArray(row.metadata?.uncertainFields) ? row.metadata.uncertainFields : []
    }));
  } finally {
    await conn.end();
  }
}

export async function updateArtifact(artifactId, patch) {
  const conn = await getConnection();
  try {
    await ensureConversationTables(conn);
    await conn.query(
      `
      UPDATE ${quoteIdentifier(ARTIFACT_TABLE)}
      SET
        status = COALESCE(?, status),
        payload_json = COALESCE(?, payload_json),
        result_json = COALESCE(?, result_json),
        metadata_json = COALESCE(?, metadata_json),
        updated_at = CURRENT_TIMESTAMP(3)
      WHERE id = ?
      `,
      [
        patch.status || null,
        patch.payload === undefined ? null : jsonParam(patch.payload, {}),
        patch.result === undefined ? null : jsonParam(patch.result),
        patch.metadata === undefined ? null : jsonParam(patch.metadata, {}),
        artifactId
      ]
    );
    return getArtifactByIdWithConnection(conn, artifactId);
  } finally {
    await conn.end();
  }
}

async function getArtifactByIdWithConnection(conn, artifactId) {
  const [rows] = await conn.query(
    `
    SELECT
      id,
      conversation_id AS conversationId,
      message_id AS messageId,
      skill_run_id AS skillRunId,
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
    WHERE id = ?
    LIMIT 1
    `,
    [artifactId]
  );
  return rows.length ? mapArtifact(rows[0]) : null;
}

export async function getArtifact(artifactId) {
  const conn = await getConnection();
  try {
    await ensureConversationTables(conn);
    return getArtifactByIdWithConnection(conn, artifactId);
  } finally {
    await conn.end();
  }
}
