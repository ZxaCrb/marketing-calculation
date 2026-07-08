import { recordAuditLog } from '../db/logRepository.js';

function clientIp(req) {
  return req.headers['x-forwarded-for']?.split(',')?.[0]?.trim() || req.socket?.remoteAddress || null;
}

export async function recordAuditSafe(req, payload) {
  try {
    await recordAuditLog({
      ...payload,
      ip: clientIp(req)
    });
  } catch {
    // Audit logging should not block the user-facing request.
  }
}
