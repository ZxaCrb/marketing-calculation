import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AdminApp } from './components/AdminApp.jsx';
import { LoginScreen } from './components/LoginScreen.jsx';
import { ProjectPresentation } from './components/ProjectPresentation.jsx';
import { UserChatApp } from './components/UserChatApp.jsx';
import { API_URL, fetchJson } from './lib/api.js';
import {
  createConversation,
  createConversationFromSession,
  createConversationFromSummary,
  titleFromText
} from './lib/conversations.js';
import {
  actionSuggestions,
  getProductSuggestionRange,
  getQuantityCompletionContext,
  quantitySuggestions
} from './lib/inputGuidance.js';
import './styles.css';

function App() {
  const [loginInput, setLoginInput] = useState('');
  const [currentUsername, setCurrentUsername] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [activePermissionIndex, setActivePermissionIndex] = useState(0);
  const [conversations, setConversations] = useState([createConversation('营销助手')]);
  const [activeId, setActiveId] = useState(conversations[0].id);
  const [input, setInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingForm, setSavingForm] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeView, setActiveView] = useState('chat');
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);
  const [productSuggestions, setProductSuggestions] = useState([]);
  const [suggestionStep, setSuggestionStep] = useState('product');
  const [suggestionRange, setSuggestionRange] = useState(null);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const [guidanceSuppressed, setGuidanceSuppressed] = useState(false);
  const [activeComposerMode, setActiveComposerMode] = useState(null);
  const messagesRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const artifactSaveTimersRef = useRef(new Map());

  const activeConversation = conversations.find((item) => item.id === activeId) || conversations[0];
  const activePermission = permissions[activePermissionIndex] || null;
  const needsPermissionChoice = permissions.length > 1;
  const isPermissionAdmin = Boolean(currentUser?.is_admin);
  const canSend = useMemo(
    () => Boolean(input.trim() && currentUsername && activePermission && !loading),
    [input, currentUsername, activePermission, loading]
  );
  const guidanceSuggestions = useMemo(() => {
    if (suggestionStep === 'quantity') return quantitySuggestions;
    if (suggestionStep === 'action') return actionSuggestions;
    return productSuggestions.map((suggestion) => ({
      ...suggestion,
      type: 'product',
      label: suggestion.product_name,
      meta: [suggestion.short_name, suggestion.product_code, suggestion.business_department].filter(Boolean).join(' · ')
    }));
  }, [suggestionStep, productSuggestions]);

  useEffect(() => {
    scrollToBottom('smooth');
  }, [
    activeConversation.messages.length,
    loading
  ]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = 'auto';
    const lineHeight = Number.parseFloat(window.getComputedStyle(textarea).lineHeight) || 28;
    const maxHeight = lineHeight * 5;
    const nextHeight = Math.min(textarea.scrollHeight, maxHeight);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [input]);

  useEffect(() => {
    const timers = artifactSaveTimersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (suggestionStep !== 'product' || guidanceSuppressed) {
      setProductSuggestions([]);
      setSuggestionRange(null);
      setActiveSuggestionIndex(0);
      return undefined;
    }

    const textarea = textareaRef.current;
    const caretIndex = textarea?.selectionStart ?? input.length;
    const range = getProductSuggestionRange(input, caretIndex);
    setSuggestionRange(range);
    setActiveSuggestionIndex(0);

    if (!range || !currentUsername || !activePermission || loading) {
      setProductSuggestions([]);
      return undefined;
    }

    const timer = window.setTimeout(async () => {
      try {
        const data = await fetchJson(`${API_URL}/api/product-suggestions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: currentUsername,
            active_permission: activePermission,
            query: range.query
          })
        });
        setProductSuggestions(data.suggestions || []);
      } catch {
        setProductSuggestions([]);
      }
    }, 180);

    return () => window.clearTimeout(timer);
  }, [input, currentUsername, activePermission, loading, suggestionStep, guidanceSuppressed]);

  function scrollToBottom(behavior = 'auto') {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    });
  }

  function handleMessagesScroll(event) {
    const element = event.currentTarget;
    const distanceToBottom = element.scrollHeight - element.scrollTop - element.clientHeight;
    setShowJumpToBottom(distanceToBottom > 160);
  }

  function updateActiveConversation(updater) {
    setConversations((current) =>
      current.map((conversation) => (conversation.id === activeId ? updater(conversation) : conversation))
    );
  }

  async function loadUserConversations(username) {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await fetchJson(`${API_URL}/api/conversations?username=${encodeURIComponent(username)}`);
      const history = data.conversations || [];
      if (history.length) {
        const nextConversations = history.map(createConversationFromSummary);
        setConversations(nextConversations);
        setActiveId(nextConversations[0].id);
        const firstConversation = nextConversations[0];
        const detail = await fetchJson(
          `${API_URL}/api/conversations/${firstConversation.sessionId}?username=${encodeURIComponent(username)}`
        );
        const loadedConversation = createConversationFromSession(detail.session);
        setConversations((current) =>
          current.map((item) =>
            item.id === firstConversation.id
              ? {
                  ...loadedConversation,
                  id: firstConversation.id
                }
              : item
          )
        );
      } else {
        const nextConversation = createConversation('营销助手');
        setConversations([nextConversation]);
        setActiveId(nextConversation.id);
      }
    } catch (error) {
      setHistoryError(error.message);
      const nextConversation = createConversation('营销助手');
      setConversations([nextConversation]);
      setActiveId(nextConversation.id);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function openConversation(conversation) {
    setActiveComposerMode(null);
    setActiveId(conversation.id);
    setSidebarOpen(false);
    clearInputGuidance();

    if (!conversation.sessionId || conversation.isLoaded) return;

    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await fetchJson(
        `${API_URL}/api/conversations/${conversation.sessionId}?username=${encodeURIComponent(currentUsername)}`
      );
      const loadedConversation = createConversationFromSession(data.session);
      setConversations((current) =>
        current.map((item) =>
          item.id === conversation.id
            ? {
                ...loadedConversation,
                id: conversation.id
              }
            : item
        )
      );
    } catch (error) {
      setHistoryError(error.message);
    } finally {
      setHistoryLoading(false);
    }
  }

  function startNewConversation() {
    const next = createConversation();
    setConversations((current) => [next, ...current]);
    setActiveId(next.id);
    setInput('');
    setActiveComposerMode(null);
    setGuidanceSuppressed(false);
    clearInputGuidance();
    setSidebarOpen(false);
  }

  function handleInputChange(event) {
    const nextInput = event.target.value;
    const caretIndex = event.target.selectionStart ?? nextInput.length;
    const quantityContext = getQuantityCompletionContext(nextInput, caretIndex);

    setInput(nextInput);

    if (suggestionStep !== 'product' && guidanceSuggestions.length > 0) {
      setGuidanceSuppressed(true);
      clearInputGuidance();
      return;
    }

    if (!quantityContext) return;
    if (quantityContext.isAfterActionKeyword) {
      clearInputGuidance();
      return;
    }

    setProductSuggestions([]);
    setSuggestionRange(null);
    setActiveSuggestionIndex(0);
    setSuggestionStep('action');
  }

  function clearInputGuidance({ resetStep = true } = {}) {
    setProductSuggestions([]);
    setSuggestionRange(null);
    setActiveSuggestionIndex(0);
    if (resetStep) setSuggestionStep('product');
  }

  function insertAtCaret({ text, range, nextStep }) {
    const textarea = textareaRef.current;
    const caretIndex = textarea?.selectionStart ?? input.length;
    const resolvedRange = range || { start: caretIndex, end: caretIndex };
    const prefix = input.slice(0, resolvedRange.start);
    const suffix = input.slice(resolvedRange.end);
    const spacer = prefix && !/\s$/u.test(prefix) ? ' ' : '';
    const trailing = suffix && !/^\s/u.test(suffix) ? ' ' : '';
    const insertedText = `${spacer}${text}${trailing || ' '}`;
    const nextInput = `${prefix}${insertedText}${suffix}`;
    const nextCaret = prefix.length + insertedText.length;

    setInput(nextInput);
    setGuidanceSuppressed(false);
    setProductSuggestions([]);
    setSuggestionRange(null);
    setActiveSuggestionIndex(0);
    setSuggestionStep(nextStep);

    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextCaret, nextCaret);
    });
  }

  function chooseGuidanceSuggestion(suggestion) {
    if (suggestion.type === 'product') {
      const textarea = textareaRef.current;
      const caretIndex = textarea?.selectionStart ?? input.length;
      const range = suggestionRange || getProductSuggestionRange(input, caretIndex);
      if (!range) return;
      insertAtCaret({ text: suggestion.short_name || suggestion.product_name, range, nextStep: 'quantity' });
      return;
    }

    if (suggestion.type === 'quantity') {
      insertAtCaret({ text: suggestion.value, nextStep: 'action' });
      return;
    }

    if (suggestion.type === 'action') {
      insertAtCaret({ text: suggestion.value, nextStep: 'product' });
    }
  }

  async function handleLogin(event) {
    event?.preventDefault();
    const username = loginInput.trim();
    if (!username) return;

    setAuthLoading(true);
    setAuthError('');
    try {
      const data = await fetchJson(`${API_URL}/api/auth/test-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username })
      });
      const nextPermissions = data.permissions || [];
      const nextUser = data.user || null;
      setCurrentUsername(data.username || username);
      setCurrentUser(nextUser);
      setPermissions(nextPermissions);
      setActivePermissionIndex(0);
      setActiveComposerMode(null);
      setActiveView(nextUser?.is_admin ? 'admin' : 'chat');
      await loadUserConversations(data.username || username);
      setInput('');
      setGuidanceSuppressed(false);
      clearInputGuidance();
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    setCurrentUsername('');
    setCurrentUser(null);
    setPermissions([]);
    setActivePermissionIndex(0);
    setLoginInput('');
    setActiveView('chat');
    setActiveComposerMode(null);
    setHistoryLoading(false);
    setHistoryError('');
    setGuidanceSuppressed(false);
    clearInputGuidance();
    const next = createConversation('营销助手');
    setConversations([next]);
    setActiveId(next.id);
  }

  async function sendChatMessage({ text, displayText = text, functionCode = null, capabilityContext = null }) {
    const requestPayload = {
      session_id: activeConversation.sessionId,
      username: currentUsername,
      active_permission: activePermission,
      message: text
    };
    if (functionCode) requestPayload.function_code = functionCode;
    if (capabilityContext) requestPayload.capability_context = capabilityContext;

    const nextMessages = [...activeConversation.messages, { role: 'user', content: displayText }];

    updateActiveConversation((conversation) => ({
      ...conversation,
      title: conversation.messages.length === 1 ? titleFromText(displayText) : conversation.title,
      messages: nextMessages
    }));
    setInput('');
    setGuidanceSuppressed(false);
    clearInputGuidance();
    setLoading(true);

    try {
      const data = await fetchJson(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload)
      });

      const assistantMessage = {
        role: 'assistant',
        content: data.assistant_reply || '我在，继续说。',
        metadata: {
          skillCode: data.skill_code,
          artifacts: data.artifacts || []
        }
      };
      updateActiveConversation((conversation) => ({
        ...conversation,
        sessionId: data.session_id,
        messages: [...nextMessages, assistantMessage],
        messageCount: nextMessages.length + 1,
        updatedAt: new Date().toISOString(),
        isLoaded: true
      }));
    } catch (error) {
      updateActiveConversation((conversation) => ({
        ...conversation,
        messages: [...nextMessages, { role: 'assistant', content: `请求失败：${error.message}` }]
      }));
    } finally {
      setLoading(false);
    }
  }

  async function sendMessage(event) {
    event?.preventDefault();
    const text = input.trim();
    if (!canSend) return;
    await sendChatMessage({
      text,
      functionCode: activeComposerMode === 'policy_qa_card' ? 'policy_qa' : null,
      capabilityContext: activeComposerMode === 'policy_qa_card' ? { entrySource: 'composer_card' } : null
    });
  }

  async function togglePolicyQaMode() {
    if (activeComposerMode === 'policy_qa_card') {
      setActiveComposerMode(null);
      return;
    }
    if (!currentUsername || !activePermission || loading) return;

    setActiveComposerMode('policy_qa_card');
    await sendChatMessage({
      text: '政策问答',
      functionCode: 'policy_qa',
      capabilityContext: { entrySource: 'composer_card' }
    });
  }

  async function openCalculationDraft() {
    if (!currentUsername || !activePermission || loading) return;

    const userMessage = { role: 'user', content: '政策测算' };
    const nextMessages = [...activeConversation.messages, userMessage];
    updateActiveConversation((conversation) => ({
      ...conversation,
      title: conversation.messages.length === 1 ? titleFromText(userMessage.content) : conversation.title,
      messages: nextMessages
    }));
    setGuidanceSuppressed(false);
    clearInputGuidance();
    setLoading(true);

    try {
      const data = await fetchJson(`${API_URL}/api/marketing-calculation/draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: activeConversation.sessionId,
          username: currentUsername,
          active_permission: activePermission
        })
      });
      const assistantMessage = {
        ...(data.assistant_message || {}),
        role: 'assistant',
        content: data.assistant_reply || data.assistant_message?.content || '请填写政策测算信息。',
        metadata: {
          ...(data.assistant_message?.metadata || {}),
          skillCode: data.skill_code,
          artifacts: data.artifacts || []
        }
      };
      updateActiveConversation((conversation) => ({
        ...conversation,
        sessionId: data.session_id,
        messages: [...nextMessages, assistantMessage],
        messageCount: nextMessages.length + 1,
        updatedAt: new Date().toISOString(),
        isLoaded: true
      }));
    } catch (error) {
      updateActiveConversation((conversation) => ({
        ...conversation,
        messages: [...nextMessages, { role: 'assistant', content: `请求失败：${error.message}` }]
      }));
    } finally {
      setLoading(false);
    }
  }

  async function submitInteractiveArtifact(artifact, value, displayText) {
    if (!currentUsername || !activePermission || loading) return;
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    if (!text) return;

    const entrySource = artifact.payload?.entrySource || artifact.metadata?.entrySource || '';
    await sendChatMessage({
      text,
      displayText: displayText || text,
      functionCode: artifact.payload?.capabilityCode || artifact.metadata?.capabilityCode || artifact.skillCode || 'policy_qa',
      capabilityContext: {
        chatId: artifact.payload?.chatId || '',
        ...(entrySource ? { entrySource } : {})
      }
    });
  }

  function replaceArtifactInMessages(messages, artifactId, updater) {
    return messages.map((message) => {
      const artifacts = message.metadata?.artifacts;
      if (!Array.isArray(artifacts)) return message;

      return {
        ...message,
        metadata: {
          ...message.metadata,
          artifacts: artifacts.map((artifact) => (artifact.id === artifactId ? updater(artifact) : artifact))
        }
      };
    });
  }

  function updateArtifactPayload(artifactId, payload) {
    updateActiveConversation((conversation) => ({
      ...conversation,
      messages: replaceArtifactInMessages(conversation.messages, artifactId, (artifact) => ({
        ...artifact,
        payload,
        status: artifact.status === 'confirmed' ? 'confirming' : artifact.status,
        result: null
      }))
    }));

    const timers = artifactSaveTimersRef.current;
    const existingTimer = timers.get(artifactId);
    if (existingTimer) window.clearTimeout(existingTimer);
    const nextTimer = window.setTimeout(async () => {
      timers.delete(artifactId);
      try {
        const data = await fetchJson(API_URL + '/api/artifacts/' + artifactId, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: currentUsername, payload })
        });
        const nextArtifact = data.artifact;
        if (!nextArtifact) return;
        updateActiveConversation((conversation) => ({
          ...conversation,
          messages: replaceArtifactInMessages(conversation.messages, artifactId, () => nextArtifact)
        }));
      } catch (error) {
        updateActiveConversation((conversation) => ({
          ...conversation,
          messages: replaceArtifactInMessages(conversation.messages, artifactId, (artifact) => ({
            ...artifact,
            result: {
              ...(artifact.result || {}),
              error: error.message
            }
          }))
        }));
      }
    }, 600);
    timers.set(artifactId, nextTimer);
  }

  async function confirmArtifact(artifact) {
    if (!artifact?.id) return;
    const pendingSaveTimer = artifactSaveTimersRef.current.get(artifact.id);
    if (pendingSaveTimer) {
      window.clearTimeout(pendingSaveTimer);
      artifactSaveTimersRef.current.delete(artifact.id);
    }
    setSavingForm(true);
    try {
      const data = await fetchJson(API_URL + '/api/artifacts/' + artifact.id + '/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentUsername, payload: artifact.payload, active_permission: activePermission })
      });
      const nextArtifact = data.artifact || {
        ...artifact,
        status: data.status || artifact.status,
        payload: data.payload || artifact.payload,
        result: data.result || artifact.result
      };

      updateActiveConversation((conversation) => ({
        ...conversation,
        messages: replaceArtifactInMessages(conversation.messages, artifact.id, () => nextArtifact)
      }));
    } catch (error) {
      updateActiveConversation((conversation) => ({
        ...conversation,
        messages: replaceArtifactInMessages(conversation.messages, artifact.id, (currentArtifact) => ({
          ...currentArtifact,
          result: {
            ...(currentArtifact.result || {}),
            error: error.message
          }
        }))
      }));
    } finally {
      setSavingForm(false);
    }
  }

  function handleKeyDown(event) {
    if (guidanceSuggestions.length) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setActiveSuggestionIndex((index) => (index + 1) % guidanceSuggestions.length);
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setActiveSuggestionIndex((index) => (index - 1 + guidanceSuggestions.length) % guidanceSuggestions.length);
        return;
      }
      if ((event.key === 'Enter' && !event.shiftKey) || event.key === 'Tab') {
        event.preventDefault();
        chooseGuidanceSuggestion(guidanceSuggestions[activeSuggestionIndex] || guidanceSuggestions[0]);
        return;
      }
      if (event.key === 'Escape') {
        clearInputGuidance();
        return;
      }
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage(event);
    }
  }

  if (!currentUsername) {
    return (
      <LoginScreen
        value={loginInput}
        loading={authLoading}
        error={authError}
        onChange={setLoginInput}
        onSubmit={handleLogin}
      />
    );
  }

  if (isPermissionAdmin && activeView === 'admin') {
    return (
      <AdminApp
        username={currentUsername}
        user={currentUser}
        onLogout={handleLogout}
        onOpenChat={() => setActiveView('chat')}
      />
    );
  }

  return (
      <UserChatApp
      sidebarOpen={sidebarOpen}
      conversations={conversations}
      activeId={activeId}
      historyLoading={historyLoading}
      historyError={historyError}
      currentUser={currentUser}
      currentUsername={currentUsername}
      isPermissionAdmin={isPermissionAdmin}
      activePermission={activePermission}
      needsPermissionChoice={needsPermissionChoice}
      permissions={permissions}
      activePermissionIndex={activePermissionIndex}
      activeConversation={activeConversation}
      loading={loading}
      savingForm={savingForm}
      showJumpToBottom={showJumpToBottom}
      input={input}
      canSend={canSend}
      guidanceSuggestions={guidanceSuggestions}
        activeSuggestionIndex={activeSuggestionIndex}
        activeComposerMode={activeComposerMode}
      messagesRef={messagesRef}
      messagesEndRef={messagesEndRef}
      textareaRef={textareaRef}
      onToggleSidebar={() => setSidebarOpen((value) => !value)}
      onStartNewConversation={startNewConversation}
      onOpenConversation={openConversation}
      onOpenAdmin={() => setActiveView('admin')}
      onLogout={handleLogout}
      onPermissionChange={setActivePermissionIndex}
      onMessagesScroll={handleMessagesScroll}
      onArtifactChange={updateArtifactPayload}
      onArtifactConfirm={confirmArtifact}
      onInteractiveSubmit={submitInteractiveArtifact}
      onJumpToBottom={() => scrollToBottom('smooth')}
      onSubmitMessage={sendMessage}
        onOpenCalculationDraft={openCalculationDraft}
        onTogglePolicyQaMode={togglePolicyQaMode}
      onInputChange={handleInputChange}
      onInputKeyDown={handleKeyDown}
      onChooseGuidanceSuggestion={chooseGuidanceSuggestion}
    />
  );
}

const isPresentationPath =
  window.location.protocol === 'file:' || window.location.pathname.replace(/\/$/u, '') === '/presentation';

createRoot(document.getElementById('root')).render(isPresentationPath ? <ProjectPresentation /> : <App />);
