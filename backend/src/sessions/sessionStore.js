import { nanoid } from 'nanoid';

const sessions = new Map();

export function createSession({ username, activePermission, activeFunction }) {
  const session = {
    id: nanoid(12),
    username,
    activePermission,
    activeFunction,
    formData: {},
    formStatus: 'draft',
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  sessions.set(session.id, session);
  return session;
}

export function getSession(sessionId) {
  return sessions.get(sessionId);
}

export function getOrCreateSession({ sessionId, username, activePermission, activeFunction }) {
  if (sessionId && sessions.has(sessionId)) {
    const session = sessions.get(sessionId);
    session.username = username || session.username;
    session.activePermission = activePermission || session.activePermission;
    session.activeFunction = activeFunction || session.activeFunction;
    session.updatedAt = new Date().toISOString();
    return session;
  }
  return createSession({ username, activePermission, activeFunction });
}

export function updateSession(sessionId, patch) {
  const session = getSession(sessionId);
  if (!session) return null;
  Object.assign(session, patch, { updatedAt: new Date().toISOString() });
  sessions.set(session.id, session);
  return session;
}
