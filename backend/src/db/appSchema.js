import { quoteIdentifier } from './tableUtils.js';

export const APP_TABLE_NAMES = {
  conversations: 'app_conversations',
  messages: 'app_messages',
  artifacts: 'app_artifacts',
  skillRuns: 'app_skill_runs',
  auditLogs: 'app_audit_logs',
  aiCallLogs: 'app_ai_call_logs'
};

async function addColumnIfMissing(conn, tableName, columnName, definition) {
  try {
    await conn.query(`
      ALTER TABLE ${quoteIdentifier(tableName)}
      ADD COLUMN ${quoteIdentifier(columnName)} ${definition}
    `);
  } catch (error) {
    if (error?.code !== 'ER_DUP_FIELDNAME') throw error;
  }
}

export async function ensureConversationTables(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(APP_TABLE_NAMES.conversations)} (
      id VARCHAR(32) PRIMARY KEY,
      username VARCHAR(80) NOT NULL,
      active_function_code VARCHAR(80) NULL,
      active_function_name VARCHAR(120) NULL,
      active_permission_json JSON NULL,
      title VARCHAR(255) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      INDEX idx_app_conversations_username_updated (username, updated_at),
      INDEX idx_app_conversations_updated (updated_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(APP_TABLE_NAMES.messages)} (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      conversation_id VARCHAR(32) NOT NULL,
      role VARCHAR(20) NOT NULL,
      content MEDIUMTEXT NOT NULL,
      metadata_json JSON NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_app_messages_conversation_created (conversation_id, created_at, id),
      CONSTRAINT fk_app_messages_conversation
        FOREIGN KEY (conversation_id) REFERENCES ${quoteIdentifier(APP_TABLE_NAMES.conversations)} (id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await addColumnIfMissing(conn, APP_TABLE_NAMES.messages, 'metadata_json', 'JSON NULL AFTER content');

  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(APP_TABLE_NAMES.artifacts)} (
      id VARCHAR(32) PRIMARY KEY,
      conversation_id VARCHAR(32) NOT NULL,
      message_id BIGINT UNSIGNED NULL,
      skill_run_id VARCHAR(32) NULL,
      skill_code VARCHAR(80) NOT NULL,
      artifact_type VARCHAR(120) NOT NULL,
      title VARCHAR(255) NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'draft',
      payload_json JSON NOT NULL,
      result_json JSON NULL,
      metadata_json JSON NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      INDEX idx_app_artifacts_conversation_created (conversation_id, created_at),
      INDEX idx_app_artifacts_message (message_id),
      INDEX idx_app_artifacts_skill_run (skill_run_id),
      INDEX idx_app_artifacts_skill_created (skill_code, created_at),
      CONSTRAINT fk_app_artifacts_conversation
        FOREIGN KEY (conversation_id) REFERENCES ${quoteIdentifier(APP_TABLE_NAMES.conversations)} (id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
  await addColumnIfMissing(conn, APP_TABLE_NAMES.artifacts, 'message_id', 'BIGINT UNSIGNED NULL AFTER conversation_id');
  await addColumnIfMissing(conn, APP_TABLE_NAMES.artifacts, 'skill_run_id', 'VARCHAR(32) NULL AFTER message_id');
  await addColumnIfMissing(conn, APP_TABLE_NAMES.artifacts, 'metadata_json', 'JSON NULL AFTER result_json');

  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(APP_TABLE_NAMES.skillRuns)} (
      id VARCHAR(32) PRIMARY KEY,
      conversation_id VARCHAR(32) NOT NULL,
      user_message_id BIGINT UNSIGNED NULL,
      assistant_message_id BIGINT UNSIGNED NULL,
      skill_code VARCHAR(80) NOT NULL,
      status VARCHAR(40) NOT NULL DEFAULT 'running',
      input_json JSON NULL,
      output_summary_json JSON NULL,
      error_message TEXT NULL,
      latency_ms INT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      INDEX idx_app_skill_runs_conversation_created (conversation_id, created_at),
      INDEX idx_app_skill_runs_skill_created (skill_code, created_at),
      INDEX idx_app_skill_runs_status_created (status, created_at),
      CONSTRAINT fk_app_skill_runs_conversation
        FOREIGN KEY (conversation_id) REFERENCES ${quoteIdentifier(APP_TABLE_NAMES.conversations)} (id)
        ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function ensureLogTables(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(APP_TABLE_NAMES.auditLogs)} (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(80) NULL,
      action VARCHAR(80) NOT NULL,
      resource_type VARCHAR(80) NULL,
      resource_id VARCHAR(120) NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'success',
      request_json JSON NULL,
      response_summary_json JSON NULL,
      error_message TEXT NULL,
      ip VARCHAR(80) NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_app_audit_logs_created (created_at),
      INDEX idx_app_audit_logs_user_created (username, created_at),
      INDEX idx_app_audit_logs_action_created (action, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(APP_TABLE_NAMES.aiCallLogs)} (
      id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      conversation_id VARCHAR(32) NULL,
      username VARCHAR(80) NULL,
      agent_name VARCHAR(80) NOT NULL,
      model VARCHAR(120) NULL,
      chat_id VARCHAR(160) NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'success',
      latency_ms INT NULL,
      request_messages_json JSON NULL,
      response_content MEDIUMTEXT NULL,
      response_raw_json JSON NULL,
      error_message TEXT NULL,
      created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      INDEX idx_app_ai_call_logs_created (created_at),
      INDEX idx_app_ai_call_logs_conversation_created (conversation_id, created_at),
      INDEX idx_app_ai_call_logs_user_created (username, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

export async function ensureAppTables(conn) {
  await ensureConversationTables(conn);
  await ensureLogTables(conn);
}
