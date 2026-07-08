import { Bot, Loader2, Menu, MessageSquare, Plus, Send, User } from 'lucide-react';
import { CalculationArtifact } from './CalculationArtifact.jsx';
import { FastGptInteractiveArtifact } from './FastGptInteractiveArtifact.jsx';

const MARKDOWN_LINK_PATTERN = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

function AssistantMessageContent({ content }) {
  const text = String(content || '');
  const parts = [];
  let lastIndex = 0;

  for (const match of text.matchAll(MARKDOWN_LINK_PATTERN)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) parts.push(text.slice(lastIndex, matchIndex));
    parts.push(
      <a href={match[2]} key={`${matchIndex}-${match[2]}`} target="_blank" rel="noopener noreferrer">
        {match[1]}
      </a>
    );
    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts.length ? parts : text;
}

export function UserChatApp({
  sidebarOpen,
  conversations,
  activeId,
  historyLoading,
  historyError,
  currentUser,
  currentUsername,
  isPermissionAdmin,
  activePermission,
  needsPermissionChoice,
  permissions,
  activePermissionIndex,
  activeConversation,
  loading,
  savingForm,
  showJumpToBottom,
  input,
  canSend,
  guidanceSuggestions,
  activeSuggestionIndex,
  activeComposerMode,
  messagesRef,
  messagesEndRef,
  textareaRef,
  onToggleSidebar,
  onStartNewConversation,
  onOpenConversation,
  onOpenAdmin,
  onLogout,
  onPermissionChange,
  onMessagesScroll,
  onArtifactChange,
  onArtifactConfirm,
  onInteractiveSubmit,
  onJumpToBottom,
  onSubmitMessage,
  onOpenCalculationDraft,
  onTogglePolicyQaMode,
  onInputChange,
  onInputKeyDown,
  onChooseGuidanceSuggestion
}) {
  const activePermissionLabel = activePermission?.can_view_all_departments
    ? '全部业务部'
    : activePermission?.department_name || activePermission?.business_department || '无权限';
  const composerActionLabels = ['政策问答', '政策测算', '营销数据', '异常数据'];
  const policyQaModeActive = activeComposerMode === 'policy_qa_card';
  const visibleComposerActionLabels = policyQaModeActive ? ['政策问答'] : composerActionLabels;

  return (
    <main className="app-shell">
      <button className="mobile-menu" type="button" onClick={onToggleSidebar} title="打开历史">
        <Menu size={20} />
      </button>

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <Bot size={24} />
          <span>营销助手</span>
        </div>

        <button className="new-chat" type="button" onClick={onStartNewConversation}>
          <Plus size={18} />
          <span>新对话</span>
        </button>

        <nav className="history-list" aria-label="历史对话">
          {historyLoading && <span className="history-status">正在加载历史</span>}
          {historyError && <span className="history-status error">{historyError}</span>}
          {conversations.map((conversation) => (
            <button
              className={`history-item ${conversation.id === activeId ? 'active' : ''}`}
              key={conversation.id}
              type="button"
              onClick={() => onOpenConversation(conversation)}
            >
              <MessageSquare size={16} />
              <span>{conversation.title}</span>
              {conversation.messageCount > 0 && <small>{conversation.messageCount} 条</small>}
            </button>
          ))}
        </nav>
      </aside>

      <section className="chat-panel">
        <div className="user-account-panel">
          <div className="user-info-card" aria-label="当前测试账号信息">
            <strong>{currentUser?.display_name || currentUsername}</strong>
            <span>{currentUsername}</span>
            {currentUser?.job_title && <span>{currentUser.job_title}</span>}
            <span>当前权限：{activePermissionLabel}</span>
          </div>
          <button className="switch-user" type="button" onClick={onLogout}>
            更换测试账号
          </button>
          {isPermissionAdmin && (
            <button className="admin-link-button" type="button" onClick={onOpenAdmin}>
              管理员界面
            </button>
          )}
        </div>

        {activePermission?.has_data_access === 0 && (
          <div className="permission-banner warning">
            <span>当前测试用户无业务部权限，可以继续问 AI，但不会返回测算数据。</span>
          </div>
        )}

        {needsPermissionChoice && (
          <div className="permission-banner">
            <span>请选择本次使用的业务部权限</span>
            <select value={activePermissionIndex} onChange={(event) => onPermissionChange(Number(event.target.value))}>
              {permissions.map((permission, index) => (
                <option value={index} key={`${permission.username}-${permission.business_department || 'all'}-${index}`}>
                  {permission.can_view_all_departments ? '全部业务部' : permission.department_name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="messages" aria-live="polite" onScroll={onMessagesScroll} ref={messagesRef}>
          {!activeConversation.messages.length && activeConversation.sessionId && (
            <article className="message assistant">
              <div className="avatar">
                <Bot size={18} />
              </div>
              <div className="bubble loading">
                <Loader2 size={18} />
                正在加载历史会话
              </div>
            </article>
          )}
          {activeConversation.messages.map((message, index) => (
            <div className="message-block" key={`${message.role}-${index}`}>
              <article className={`message ${message.role}`}>
                <div className="avatar">{message.role === 'user' ? <User size={18} /> : <Bot size={18} />}</div>
                <div className="bubble">
                  {message.role === 'assistant' ? <AssistantMessageContent content={message.content} /> : message.content}
                </div>
              </article>
              {Array.isArray(message.metadata?.artifacts) &&
                message.metadata.artifacts.map((artifact) =>
                  artifact.type === 'marketing_calculation_table' ? (
                    <CalculationArtifact
                      artifact={artifact}
                      key={artifact.id}
                      currentUsername={currentUsername}
                      activePermission={activePermission}
                      saving={savingForm}
                      onChange={onArtifactChange}
                      onConfirm={onArtifactConfirm}
                    />
                  ) : artifact.type === 'fastgpt_interactive' ? (
                    <FastGptInteractiveArtifact
                      artifact={artifact}
                      key={artifact.id}
                      disabled={loading}
                      onSubmit={onInteractiveSubmit}
                    />
                  ) : null
                )}
            </div>
          ))}
          {loading && (
            <article className="message assistant">
              <div className="avatar">
                <Bot size={18} />
              </div>
              <div className="bubble loading">
                <Loader2 size={18} />
                正在处理
              </div>
            </article>
          )}
          <div className="messages-end" ref={messagesEndRef} />
        </div>

        {showJumpToBottom && (
          <button className="jump-bottom" type="button" onClick={onJumpToBottom}>
            跳到底部
          </button>
        )}

        <form className="composer" onSubmit={onSubmitMessage}>
          <div className="composer-box">
            {guidanceSuggestions.length > 0 && (
              <div className="product-suggestions">
                {guidanceSuggestions.map((suggestion, index) => (
                  <button
                    className={`product-suggestion ${index === activeSuggestionIndex ? 'active' : ''}`}
                    type="button"
                    key={`${suggestion.type}-${suggestion.product_code || suggestion.value || suggestion.product_name}-${suggestion.business_department || index}`}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      onChooseGuidanceSuggestion(suggestion);
                    }}
                  >
                    <strong>{suggestion.label}</strong>
                    {suggestion.meta && <span>{suggestion.meta}</span>}
                  </button>
                ))}
              </div>
            )}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={onInputChange}
              onKeyDown={onInputKeyDown}
              placeholder="给营销助手发消息"
              rows={1}
            />
            <button className="attachment-button" type="button" title="附件上传">
              <Plus size={18} />
            </button>
            <div className="composer-action-list" aria-label="快捷入口">
                {visibleComposerActionLabels.map((label) => (
                  <button
                    className={`composer-action-button ${label === '政策问答' && policyQaModeActive ? 'active' : ''}`}
                    type="button"
                    key={label}
                    onClick={
                      label === '政策问答'
                        ? onTogglePolicyQaMode
                        : label === '政策测算'
                          ? onOpenCalculationDraft
                          : undefined
                    }
                    disabled={
                      (label === '政策测算' && loading) ||
                      (label === '政策问答' && loading && !policyQaModeActive)
                    }
                    aria-pressed={label === '政策问答' ? policyQaModeActive : undefined}
                  >
                  {label}
                </button>
              ))}
            </div>
            <button className="send-button" type="submit" disabled={!canSend} title="发送">
              {loading ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
