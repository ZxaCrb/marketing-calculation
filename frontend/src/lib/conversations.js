function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 6) return '\u51cc\u6668\u597d';
  if (hour < 12) return '\u65e9\u4e0a\u597d';
  if (hour < 14) return '\u4e2d\u5348\u597d';
  if (hour < 18) return '\u4e0b\u5348\u597d';
  return '\u665a\u4e0a\u597d';
}

function welcomeText() {
  return `${getGreeting()}\uff0c\u8bf7\u95ee\u6211\u6709\u4ec0\u4e48\u53ef\u4ee5\u5e2e\u52a9\u4f60\uff1f`;
}

function generateId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export function createConversation(title = '\u65b0\u5bf9\u8bdd') {
  return {
    id: generateId(),
    title,
    sessionId: null,
    messages: [{ role: 'assistant', content: welcomeText() }],
    isLoaded: true
  };
}

export function titleFromText(text) {
  const compact = text.replace(/\s+/g, ' ').trim();
  return compact.length > 18 ? `${compact.slice(0, 18)}...` : compact || '\u65b0\u5bf9\u8bdd';
}

export function createConversationFromSummary(summary) {
  return {
    ...createConversation(summary.title || '\u65b0\u5bf9\u8bdd'),
    id: summary.id,
    sessionId: summary.id,
    title: summary.title || '\u65b0\u5bf9\u8bdd',
    messages: [],
    updatedAt: summary.updated_at,
    messageCount: summary.message_count || 0,
    isLoaded: false
  };
}

export function createConversationFromSession(session) {
  const messages = Array.isArray(session?.messages) && session.messages.length
    ? session.messages
    : [{ role: 'assistant', content: welcomeText() }];

  return {
    ...createConversation(session?.title || '\u65b0\u5bf9\u8bdd'),
    id: session.id,
    sessionId: session.id,
    title: session.title || titleFromText(messages.find((message) => message.role === 'user')?.content || ''),
    messages,
    updatedAt: session.updatedAt,
    messageCount: messages.length,
    isLoaded: true
  };
}
