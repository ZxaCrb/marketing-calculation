import { nanoid } from 'nanoid';
import { APP_TABLE_NAMES, ensureConversationTables } from '../db/appSchema.js';
import { getConnection } from '../db/mysql.js';
import { quoteIdentifier } from '../db/tableUtils.js';

const SKILL_RUN_TABLE = APP_TABLE_NAMES.skillRuns;
const ARTIFACT_TABLE = APP_TABLE_NAMES.artifacts;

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
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeLimit(value, fallback = 100, max = 500) {
  const limit = Number(value);
  if (!Number.isFinite(limit) || limit <= 0) return fallback;
  return Math.min(Math.floor(limit), max);
}

function mapSkillRun(row) {
  return {
    id: row.id,
    conversationId: row.conversationId,
    username: row.username || null,
    userMessageId: row.userMessageId === undefined || row.userMessageId === null ? null : Number(row.userMessageId),
    assistantMessageId:
      row.assistantMessageId === undefined || row.assistantMessageId === null ? null : Number(row.assistantMessageId),
    skillCode: row.skillCode,
    status: row.status,
    input: parseJson(row.inputJson),
    outputSummary: parseJson(row.outputSummaryJson),
    errorMessage: row.errorMessage || null,
    latencyMs: row.latencyMs === undefined || row.latencyMs === null ? null : Number(row.latencyMs),
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt)
  };
}

function mapSkillArtifact(row) {
  return {
    id: row.id,
    type: row.artifactType,
    title: row.title,
    status: row.status,
    payload: parseJson(row.payloadJson, {}),
    result: parseJson(row.resultJson),
    metadata: parseJson(row.metadataJson, {}),
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt)
  };
}

export async function createSkillRun({
  conversationId,
  userMessageId = null,
  skillCode,
  status = 'running',
  input = null
}) {
  const id = nanoid(12);
  const conn = await getConnection();
  try {
    await ensureConversationTables(conn);
    await conn.query(
      `
      INSERT INTO ${quoteIdentifier(SKILL_RUN_TABLE)}
        (id, conversation_id, user_message_id, skill_code, status, input_json)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [id, conversationId, userMessageId, skillCode, status, jsonParam(input)]
    );
    return {
      id,
      conversationId,
      userMessageId,
      assistantMessageId: null,
      skillCode,
      status,
      errorMessage: null,
      latencyMs: null
    };
  } finally {
    await conn.end();
  }
}

export async function updateSkillRun(skillRunId, patch) {
  const conn = await getConnection();
  try {
    await ensureConversationTables(conn);
    await conn.query(
      `
      UPDATE ${quoteIdentifier(SKILL_RUN_TABLE)}
      SET
        assistant_message_id = COALESCE(?, assistant_message_id),
        status = COALESCE(?, status),
        output_summary_json = COALESCE(?, output_summary_json),
        error_message = ?,
        latency_ms = COALESCE(?, latency_ms),
        updated_at = CURRENT_TIMESTAMP(3)
      WHERE id = ?
      `,
      [
        patch.assistantMessageId || null,
        patch.status || null,
        patch.outputSummary === undefined ? null : jsonParam(patch.outputSummary),
        patch.errorMessage === undefined ? null : patch.errorMessage,
        patch.latencyMs === undefined ? null : patch.latencyMs,
        skillRunId
      ]
    );

    const [rows] = await conn.query(
      `
      SELECT
        id,
        conversation_id AS conversationId,
        NULL AS username,
        user_message_id AS userMessageId,
        assistant_message_id AS assistantMessageId,
        skill_code AS skillCode,
        status,
        input_json AS inputJson,
        output_summary_json AS outputSummaryJson,
        error_message AS errorMessage,
        latency_ms AS latencyMs,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM ${quoteIdentifier(SKILL_RUN_TABLE)}
      WHERE id = ?
      LIMIT 1
      `,
      [skillRunId]
    );
    return rows.length ? mapSkillRun(rows[0]) : null;
  } finally {
    await conn.end();
  }
}

export async function listSkillRuns({ limit = 100, skillCode = '' } = {}) {
  const conn = await getConnection();
  try {
    await ensureConversationTables(conn);
    const conditions = [];
    const params = [];
    if (skillCode) {
      conditions.push('sr.skill_code = ?');
      params.push(skillCode);
    }

    const [rows] = await conn.query(
      `
      SELECT
        sr.id,
        sr.conversation_id AS conversationId,
        c.username,
        sr.user_message_id AS userMessageId,
        sr.assistant_message_id AS assistantMessageId,
        sr.skill_code AS skillCode,
        sr.status,
        sr.input_json AS inputJson,
        sr.output_summary_json AS outputSummaryJson,
        sr.error_message AS errorMessage,
        sr.latency_ms AS latencyMs,
        sr.created_at AS createdAt,
        sr.updated_at AS updatedAt
      FROM ${quoteIdentifier(SKILL_RUN_TABLE)} sr
      LEFT JOIN ${quoteIdentifier(APP_TABLE_NAMES.conversations)} c ON c.id = sr.conversation_id
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY sr.created_at DESC
      LIMIT ?
      `,
      [...params, normalizeLimit(limit)]
    );

    const skillRuns = rows.map(mapSkillRun);
    const skillRunIds = skillRuns.map((run) => run.id).filter(Boolean);
    if (!skillRunIds.length) return skillRuns.map((run) => ({ ...run, artifacts: [] }));

    const [artifactRows] = await conn.query(
      `
      SELECT
        id,
        skill_run_id AS skillRunId,
        artifact_type AS artifactType,
        title,
        status,
        payload_json AS payloadJson,
        result_json AS resultJson,
        metadata_json AS metadataJson,
        created_at AS createdAt,
        updated_at AS updatedAt
      FROM ${quoteIdentifier(ARTIFACT_TABLE)}
      WHERE skill_run_id IN (?)
      ORDER BY created_at, id
      `,
      [skillRunIds]
    );
    const artifactsBySkillRun = new Map();
    artifactRows.forEach((row) => {
      const list = artifactsBySkillRun.get(row.skillRunId) || [];
      list.push(mapSkillArtifact(row));
      artifactsBySkillRun.set(row.skillRunId, list);
    });

    return skillRuns.map((run) => ({
      ...run,
      artifacts: artifactsBySkillRun.get(run.id) || []
    }));
  } finally {
    await conn.end();
  }
}
