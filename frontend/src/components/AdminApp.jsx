import { useEffect, useState } from 'react';
import { Activity, Bot, CheckCircle2, Database, Loader2, MessageSquare, Shield, User } from 'lucide-react';
import { API_URL, fetchJson } from '../lib/api.js';
import { formatDateTime } from '../lib/formatters.js';

export function AdminApp({ username, user, onLogout, onOpenChat }) {
  const [activeSection, setActiveSection] = useState('permissions');

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <div className="brand">
          <Shield size={24} />
          <span>管理后台</span>
        </div>
        <nav className="admin-nav" aria-label="管理功能">
          <AdminNavItem active={activeSection === 'permissions'} icon={<Shield size={16} />} label="权限管理" onClick={() => setActiveSection('permissions')} />
          <AdminNavItem active={activeSection === 'conversations'} icon={<MessageSquare size={16} />} label="会话记录" onClick={() => setActiveSection('conversations')} />
          <AdminNavItem active={activeSection === 'auditLogs'} icon={<CheckCircle2 size={16} />} label="审计日志" onClick={() => setActiveSection('auditLogs')} />
          <AdminNavItem active={activeSection === 'skillRuns'} icon={<Activity size={16} />} label="Skill 监控" onClick={() => setActiveSection('skillRuns')} />
          <AdminNavItem active={activeSection === 'aiLogs'} icon={<Bot size={16} />} label="AI 调用" onClick={() => setActiveSection('aiLogs')} />
          <AdminNavItem active={activeSection === 'analytics'} icon={<Database size={16} />} label="数据看板" onClick={() => setActiveSection('analytics')} />
        </nav>
      </aside>

      <section className="admin-main">
        <header className="admin-header">
          <div>
            <h1>管理员界面</h1>
            <span>{user?.display_name || username}</span>
          </div>
          <div className="admin-header-actions">
            <button type="button" onClick={onOpenChat}>
              <Bot size={16} />
              <span>营销助手</span>
            </button>
            <button type="button" onClick={onLogout}>
              <User size={16} />
              <span>退出</span>
            </button>
          </div>
        </header>

        {activeSection === 'permissions' && <PermissionManagementPanel adminUsername={username} />}
        {activeSection === 'conversations' && <AdminConversationPanel adminUsername={username} />}
        {activeSection === 'auditLogs' && <AdminAuditLogPanel adminUsername={username} />}
        {activeSection === 'skillRuns' && <AdminSkillRunPanel adminUsername={username} />}
        {activeSection === 'aiLogs' && <AdminAiCallLogPanel adminUsername={username} />}
        {activeSection === 'analytics' && <AdminDataPanel adminUsername={username} />}
      </section>
    </main>
  );
}

function AdminNavItem({ active, icon, label, onClick }) {
  return (
    <button className={`admin-nav-item ${active ? 'active' : ''}`} type="button" onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function PermissionManagementPanel({ adminUsername }) {
  const [businessDepartments, setBusinessDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedMap, setSelectedMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingLdap, setSavingLdap] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadPermissionData() {
      setLoading(true);
      setError('');
      try {
        const [departmentData, userData] = await Promise.all([
          fetchJson(`${API_URL}/api/business-departments`),
          fetchJson(`${API_URL}/api/permission-users?admin=${encodeURIComponent(adminUsername)}`)
        ]);
        const departments = departmentData.business_departments || [];
        const nextUsers = userData.users || [];
        setBusinessDepartments(departments);
        setUsers(nextUsers);
        setSelectedMap(Object.fromEntries(nextUsers.map((item) => [item.username, item.permissions || []])));
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }
    loadPermissionData();
  }, [adminUsername]);

  function updateUserPermissions(ldap, values) {
    setSelectedMap((current) => ({ ...current, [ldap]: values }));
  }

  async function savePermissions(ldap) {
    setSavingLdap(ldap);
    setError('');
    try {
      const data = await fetchJson(`${API_URL}/api/permission-users/${encodeURIComponent(ldap)}/permissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admin: adminUsername,
          permissions: selectedMap[ldap] || []
        })
      });
      updateUserPermissions(ldap, data.permissions || []);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSavingLdap('');
    }
  }

  return (
    <section className="permission-panel">
      <header className="modal-header">
        <div>
          <h2>人员权限变更</h2>
          <span>{users.length} 人</span>
        </div>
      </header>

      {error && <p className="modal-error">{error}</p>}
      {loading ? (
        <LoadingRow />
      ) : (
        <div className="permission-table-wrap">
          <table className="permission-table">
            <thead>
              <tr>
                <th>LDAP</th>
                <th>部门名称</th>
                <th>职位</th>
                <th>权限</th>
                <th>保存</th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => {
                const selected = selectedMap[item.username] || [];
                return (
                  <tr key={item.username}>
                    <td>{item.username}</td>
                    <td>{item.employee_department_name}</td>
                    <td>{item.job_title}</td>
                    <td>
                      <div className="permission-select-cell">
                        <div className="permission-select-actions">
                          <button type="button" onClick={() => updateUserPermissions(item.username, businessDepartments)}>
                            全选
                          </button>
                          <button type="button" onClick={() => updateUserPermissions(item.username, [])}>
                            清空
                          </button>
                        </div>
                        <select
                          multiple
                          value={selected}
                          onChange={(event) =>
                            updateUserPermissions(
                              item.username,
                              Array.from(event.target.selectedOptions).map((option) => option.value)
                            )
                          }
                        >
                          {businessDepartments.map((department) => (
                            <option value={department} key={department}>
                              {department}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td>
                      <button className="row-confirm-button" type="button" onClick={() => savePermissions(item.username)}>
                        {savingLdap === item.username ? '保存中' : '保存'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AdminConversationPanel({ adminUsername }) {
  const [conversations, setConversations] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingSessionId, setLoadingSessionId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadConversations() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchJson(`${API_URL}/api/admin/conversations?admin=${encodeURIComponent(adminUsername)}&limit=200`);
        setConversations(data.conversations || []);
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }
    loadConversations();
  }, [adminUsername]);

  async function openSession(sessionId) {
    setLoadingSessionId(sessionId);
    setError('');
    try {
      const data = await fetchJson(`${API_URL}/api/conversations/${sessionId}?admin=${encodeURIComponent(adminUsername)}`);
      setSelectedSession(data.session || null);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoadingSessionId('');
    }
  }

  return (
    <section className="admin-content-panel">
      <AdminPanelHeader title="会话记录" count={`${conversations.length} 条`} />
      {error && <p className="modal-error">{error}</p>}
      {loading ? (
        <LoadingRow />
      ) : (
        <div className="admin-record-layout">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>用户</th>
                  <th>标题</th>
                  <th>消息数</th>
                  <th>更新时间</th>
                  <th>查看</th>
                </tr>
              </thead>
              <tbody>
                {conversations.map((conversation) => (
                  <tr key={conversation.id}>
                    <td>{conversation.username}</td>
                    <td>{conversation.title}</td>
                    <td>{conversation.message_count}</td>
                    <td>{formatDateTime(conversation.updated_at)}</td>
                    <td>
                      <button className="row-confirm-button" type="button" onClick={() => openSession(conversation.id)}>
                        {loadingSessionId === conversation.id ? '加载中' : '查看'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <aside className="admin-detail-panel">
            <header>
              <h3>{selectedSession?.title || '会话详情'}</h3>
              {selectedSession && <span>{selectedSession.username}</span>}
            </header>
            {selectedSession ? (
              <div className="admin-message-list">
                {(selectedSession.messages || []).map((message, index) => (
                  <article className={`admin-message ${message.role}`} key={`${message.role}-${index}`}>
                    <strong>{message.role === 'user' ? '用户' : '助手'}</strong>
                    <p>{message.content}</p>
                    <span>{formatDateTime(message.createdAt)}</span>
                  </article>
                ))}
              </div>
            ) : (
              <p className="admin-empty">请选择一条会话</p>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}

function AdminDataPanel({ adminUsername }) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadConversations() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchJson(`${API_URL}/api/admin/conversations?admin=${encodeURIComponent(adminUsername)}&limit=500`);
        setConversations(data.conversations || []);
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }
    loadConversations();
  }, [adminUsername]);

  const today = new Date().toDateString();
  const activeUsers = new Set(conversations.map((item) => item.username).filter(Boolean)).size;
  const totalMessages = conversations.reduce((sum, item) => sum + Number(item.message_count || 0), 0);
  const todayCount = conversations.filter((item) => {
    const date = new Date(item.updated_at);
    return !Number.isNaN(date.getTime()) && date.toDateString() === today;
  }).length;

  return (
    <section className="admin-content-panel">
      <AdminPanelHeader title="数据看板" count="会话维度" />
      {error && <p className="modal-error">{error}</p>}
      {loading ? (
        <LoadingRow />
      ) : (
        <div className="admin-metrics">
          <AdminMetric label="总会话" value={conversations.length} />
          <AdminMetric label="活跃用户" value={activeUsers} />
          <AdminMetric label="总消息" value={totalMessages} />
          <AdminMetric label="今日更新" value={todayCount} />
        </div>
      )}
    </section>
  );
}

function AdminAuditLogPanel({ adminUsername }) {
  const [logs, setLogs] = useState([]);
  const [selectedLog, setSelectedLog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadLogs() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchJson(`${API_URL}/api/admin/audit-logs?admin=${encodeURIComponent(adminUsername)}&limit=200`);
        setLogs(data.logs || []);
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }
    loadLogs();
  }, [adminUsername]);

  return (
    <section className="admin-content-panel">
      <AdminPanelHeader title="审计日志" count={`${logs.length} 条`} />
      {error && <p className="modal-error">{error}</p>}
      {loading ? (
        <LoadingRow />
      ) : (
        <div className="admin-record-layout">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>用户</th>
                  <th>动作</th>
                  <th>资源</th>
                  <th>状态</th>
                  <th>查看</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatDateTime(log.created_at)}</td>
                    <td>{log.username || '-'}</td>
                    <td>{log.action}</td>
                    <td>{[log.resource_type, log.resource_id].filter(Boolean).join(' / ') || '-'}</td>
                    <td>{log.status}</td>
                    <td>
                      <button className="row-confirm-button" type="button" onClick={() => setSelectedLog(log)}>
                        查看
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminJsonDetail title="审计详情" item={selectedLog} emptyText="请选择一条审计日志" />
        </div>
      )}
    </section>
  );
}

function AdminSkillRunPanel({ adminUsername }) {
  const [skillRuns, setSkillRuns] = useState([]);
  const [selectedSkill, setSelectedSkill] = useState('');
  const [selectedRun, setSelectedRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadSkillRuns() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          admin: adminUsername,
          limit: '200'
        });
        if (selectedSkill) params.set('skill_code', selectedSkill);
        const data = await fetchJson(`${API_URL}/api/admin/skill-runs?${params.toString()}`);
        setSkillRuns(data.skill_runs || []);
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }
    loadSkillRuns();
  }, [adminUsername, selectedSkill]);

  const skillCodes = Array.from(new Set(skillRuns.map((item) => item.skillCode).filter(Boolean))).sort();

  return (
    <section className="admin-content-panel">
      <AdminPanelHeader title="Skill 监控" count={`${skillRuns.length} 条`} />
      {error && <p className="modal-error">{error}</p>}
      <div className="admin-filter-row">
        <select value={selectedSkill} onChange={(event) => setSelectedSkill(event.target.value)}>
          <option value="">全部 skill</option>
          {skillCodes.map((skillCode) => (
            <option value={skillCode} key={skillCode}>
              {skillCode}
            </option>
          ))}
        </select>
      </div>
      {loading ? (
        <LoadingRow />
      ) : (
        <div className="admin-record-layout">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>用户</th>
                  <th>Skill</th>
                  <th>状态</th>
                  <th>耗时</th>
                  <th>产物</th>
                  <th>查看</th>
                </tr>
              </thead>
              <tbody>
                {skillRuns.map((run) => (
                  <tr key={run.id}>
                    <td>{formatDateTime(run.createdAt)}</td>
                    <td>{run.username || '-'}</td>
                    <td>{run.skillCode}</td>
                    <td>{run.status}</td>
                    <td>{run.latencyMs ? `${run.latencyMs}ms` : '-'}</td>
                    <td>{run.artifacts?.length || 0}</td>
                    <td>
                      <button className="row-confirm-button" type="button" onClick={() => setSelectedRun(run)}>
                        查看
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminJsonDetail title="Skill 返回详情" item={selectedRun} emptyText="请选择一条 skill 运行记录" />
        </div>
      )}
    </section>
  );
}

function AdminAiCallLogPanel({ adminUsername }) {
  const [logs, setLogs] = useState([]);
  const [selectedLog, setSelectedLog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadLogs() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchJson(`${API_URL}/api/admin/ai-call-logs?admin=${encodeURIComponent(adminUsername)}&limit=200`);
        setLogs(data.logs || []);
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    }
    loadLogs();
  }, [adminUsername]);

  return (
    <section className="admin-content-panel">
      <AdminPanelHeader title="AI 调用" count={`${logs.length} 条`} />
      {error && <p className="modal-error">{error}</p>}
      {loading ? (
        <LoadingRow />
      ) : (
        <div className="admin-record-layout">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>用户</th>
                  <th>Agent</th>
                  <th>模型</th>
                  <th>耗时</th>
                  <th>状态</th>
                  <th>查看</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatDateTime(log.created_at)}</td>
                    <td>{log.username || '-'}</td>
                    <td>{log.agent_name}</td>
                    <td>{log.model || '-'}</td>
                    <td>{log.latency_ms ? `${log.latency_ms}ms` : '-'}</td>
                    <td>{log.status}</td>
                    <td>
                      <button className="row-confirm-button" type="button" onClick={() => setSelectedLog(log)}>
                        查看
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminJsonDetail title="调用详情" item={selectedLog} emptyText="请选择一条 AI 调用" />
        </div>
      )}
    </section>
  );
}

function AdminJsonDetail({ title, item, emptyText }) {
  const createdAt = item?.created_at || item?.createdAt;
  return (
    <aside className="admin-detail-panel">
      <header>
        <h3>{item ? title : '详情'}</h3>
        {createdAt && <span>{formatDateTime(createdAt)}</span>}
      </header>
      {item ? (
        <pre className="admin-json-detail">{JSON.stringify(item, null, 2)}</pre>
      ) : (
        <p className="admin-empty">{emptyText}</p>
      )}
    </aside>
  );
}

function AdminPanelHeader({ title, count }) {
  return (
    <header className="admin-panel-header">
      <div>
        <h2>{title}</h2>
        <span>{count}</span>
      </div>
    </header>
  );
}

function AdminMetric({ label, value }) {
  return (
    <section className="admin-metric">
      <span>{label}</span>
      <strong>{value}</strong>
    </section>
  );
}

function LoadingRow() {
  return (
    <div className="modal-loading">
      <Loader2 size={18} className="spin" />
      <span>正在加载</span>
    </div>
  );
}
