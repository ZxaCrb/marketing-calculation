import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Bot,
  CheckCircle2,
  ChevronDown,
  Database,
  Loader2,
  Menu,
  MessageSquare,
  Plus,
  Send,
  Shield,
  User,
  X
} from 'lucide-react';
import './styles.css';

const API_URL = import.meta.env.VITE_API_URL || '';
const DEFAULT_FUNCTION_CODE = 'marketing_calculation';
const example = '红爵330*24瓶 10件，同时搭赠 超勇280*24瓶 3件，同时固投 100元，同时搭赠 清爽330*12听 5件';

const activityOptions = ['待确认', '搭赠', '固投', '随量'];
const quantitySuggestions = ['5件', '10件', '15件'].map((value) => ({ type: 'quantity', value, label: value }));
const actionSuggestions = ['搭赠', '固投', '随量'].map((value) => ({ type: 'action', value, label: value }));
const actionKeywords = new Set(['搭赠', '固投', '固定投入', '随量']);

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 6) return '凌晨好';
  if (hour < 12) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function welcomeText() {
  return `${getGreeting()}，请问我有什么可以帮助你？`;
}

function createConversation(title = '新对话') {
  return {
    id: crypto.randomUUID(),
    title,
    sessionId: null,
    messages: [{ role: 'assistant', content: welcomeText() }],
    formData: {},
    formStatus: 'draft',
    calculationData: null,
    rowConfirmations: {},
    missingFields: [],
    uncertainFields: [],
    logs: []
  };
}

function titleFromText(text) {
  const compact = text.replace(/\s+/g, ' ').trim();
  return compact.length > 18 ? `${compact.slice(0, 18)}...` : compact || '新对话';
}

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!response.ok) throw new Error(data.error || data.message || `请求失败：HTTP ${response.status}`);
  return data;
}

function recordToActivity(record) {
  if (!record) return '待确认';
  if (record.type?.includes('赠品')) return '搭赠';
  if (record.type?.includes('固定投入')) return '固投';
  if (record.type?.includes('随量')) return '随量';
  return '待确认';
}

function activityToType(activity, isMain = false) {
  if (activity === '搭赠') return isMain ? '搭赠中的主售卖产品' : '搭赠中的赠品产品';
  if (activity === '固投') return '固定投入中的主售卖产品';
  if (activity === '随量') return '随量中的主售卖产品';
  return '待确认';
}

function normalizeRecords(formData = {}) {
  if (Array.isArray(formData.records)) return formData.records;

  const records = [];
  const items = Array.isArray(formData.items) ? formData.items : [];
  const fixedCosts = Array.isArray(formData.fixed_costs) ? formData.fixed_costs : [];

  items.forEach((item, index) => {
    records.push({
      productName: item.product_name_raw || '',
      type: item.behavior_code ? item.behavior_code : '待确认',
      quantity: item.quantity ?? '',
      unit: item.unit || '件',
      price: null,
      groupId: `group_${index + 1}`,
      needsConfirmation: true,
      note: item.behavior_description || ''
    });
  });

  fixedCosts.forEach((cost, index) => {
    records.push({
      productName: '固定投入',
      type: '固定投入中的主售卖产品',
      quantity: '',
      unit: '',
      price: cost.amount ?? '',
      groupId: items.length ? 'group_1' : `group_${index + 1}`,
      needsConfirmation: false,
      note: ''
    });
  });

  return records;
}

function buildTaskRows(records) {
  const groups = [];
  const groupMap = new Map();

  records.forEach((record, index) => {
    const groupId = record.groupId || `group_${groups.length + 1}`;
    if (!groupMap.has(groupId)) {
      const group = { groupId, records: [] };
      groups.push(group);
      groupMap.set(groupId, group);
    }
    groupMap.get(groupId).records.push({ record, index });
  });

  const rows = [];
  groups.forEach((group, groupIndex) => {
    let mainEntries = group.records.filter(
      ({ record }) => record.type?.includes('主售卖产品') && !record.type?.includes('固定投入')
    );
    if (!mainEntries.length) {
      mainEntries = group.records.filter(({ record }) => !record.type?.includes('赠品') && !record.type?.includes('固定投入'));
    }
    if (!mainEntries.length) {
      mainEntries = [group.records[0]];
    }

    const mainIndexSet = new Set(mainEntries.map((entry) => entry.index));
    const activityEntries = group.records.filter((entry) => !mainIndexSet.has(entry.index));
    const entries = activityEntries.length ? activityEntries : [mainEntries[0]];
    const mainProducts = mainEntries.map(({ record, index }) => ({
      recordIndex: index,
      productName: record.productName || '',
      quantity: record.quantity ?? '',
      unit: record.unit || '件'
    }));

    entries.forEach((entry, rowIndex) => {
      const activity = mainIndexSet.has(entry.index) && activityEntries.length ? '待确认' : recordToActivity(entry.record);
      rows.push({
        key: `${group.groupId}-${entry.index}-${rowIndex}`,
        taskNo: rowIndex === 0 ? groupIndex + 1 : '',
        groupId: group.groupId,
        mainProducts,
        activityRecordIndex: entry.index,
        showMain: rowIndex === 0,
        activity,
        activityTarget: activity === '固投' ? '' : entry.record.productName || '',
        activityQuantity: activity === '固投' ? '' : entry.record.quantity ?? '',
        activityUnit: activity === '固投' ? '' : entry.record.unit || '件',
        amount: activity === '固投' || activity === '随量' ? entry.record.price ?? '' : '',
        note: entry.record.note || '',
        needsConfirmation: entry.record.needsConfirmation
      });
    });
  });

  return rows;
}

function formatQuantity(quantity, unit) {
  if (quantity === undefined || quantity === null || quantity === '') return '';
  return `${quantity}${unit || ''}`;
}

function rowSignature(row) {
  return JSON.stringify({
    mainProducts: row.mainProducts,
    activity: row.activity,
    activityTarget: row.activityTarget,
    activityQuantity: row.activityQuantity,
    activityUnit: row.activityUnit,
    amount: row.amount,
    note: row.note
  });
}

function buildTaskSummaries(rows) {
  const summaries = [];
  const groups = new Map();

  rows.forEach((row) => {
    if (!groups.has(row.groupId)) {
      groups.set(row.groupId, []);
      summaries.push({ groupId: row.groupId, rows: groups.get(row.groupId) });
    }
    groups.get(row.groupId).push(row);
  });

  return summaries.map((group, index) => {
    const firstRow = group.rows[0];
    const mainText = (firstRow?.mainProducts || [])
      .map((product) => `${product.productName || '待确认产品'} 售出${formatQuantity(product.quantity, product.unit) || '待确认数量'}`)
      .join('、');
    const activities = group.rows
      .map((row) => {
        if (row.activity?.includes('搭赠')) {
          return `搭赠${row.activityTarget || '待确认产品'}${formatQuantity(row.activityQuantity, row.activityUnit)}`;
        }
        if (row.activity?.includes('固投') || row.activity?.includes('固定投入')) {
          return `固定投入${row.amount || '待确认'}元`;
        }
        if (row.activity?.includes('随量')) {
          return `随量${row.amount || '待确认'}元`;
        }
        return '';
      })
      .filter(Boolean)
      .join('、');

    return {
      key: group.groupId,
      text: `测算任务${index + 1}：当 ${mainText || '待确认主产品'} 时，会同时进行${activities || '待确认活动'}。`
    };
  });
}

function isPlainValue(value) {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value);
}

function formatCellValue(value) {
  if (value === null || value === undefined || value === '') return '-';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function formatCalculationValue(value, empty = '-') {
  if (value === null || value === undefined || value === '') return empty;
  const numberValue = Number(value);
  if (Number.isFinite(numberValue)) {
    return numberValue.toLocaleString('zh-CN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });
  }
  return String(value);
}

function valueClassName(value) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return '';
  if (numberValue < 0) return 'negative-value';
  if (numberValue > 0) return 'positive-value';
  return '';
}

function getProductSuggestionRange(text, caretIndex) {
  const beforeCaret = text.slice(0, caretIndex);
  const match = beforeCaret.match(/([^\s，,。；;、：:（）()]{2,})$/u);
  if (!match) return null;
  const query = match[1].trim();
  if (query.length < 2) return null;
  if (actionKeywords.has(query)) return null;
  return {
    query,
    start: caretIndex - match[1].length,
    end: caretIndex
  };
}

function getQuantityCompletionContext(text, caretIndex) {
  const beforeCaret = text.slice(0, caretIndex);
  const match = beforeCaret.match(/(\d+(?:\.\d+)?)\s*(件|箱)\s*$/u);
  if (!match) return null;

  const quantityStart = beforeCaret.length - match[0].length;
  const delimiterIndexes = ['，', ',', '。', '；', ';', '、', '\n'].map((delimiter) =>
    beforeCaret.lastIndexOf(delimiter, quantityStart)
  );
  const lastDelimiterIndex = Math.max(-1, ...delimiterIndexes);
  const currentSegment = beforeCaret.slice(lastDelimiterIndex + 1, quantityStart);
  const isAfterActionKeyword = [...actionKeywords].some((keyword) => currentSegment.includes(keyword));

  return {
    quantity: match[1],
    unit: match[2],
    isAfterActionKeyword
  };
}

function App() {
  const [loginInput, setLoginInput] = useState('');
  const [currentUsername, setCurrentUsername] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [activePermissionIndex, setActivePermissionIndex] = useState(0);
  const [conversations, setConversations] = useState([createConversation('营销测算')]);
  const [activeId, setActiveId] = useState(conversations[0].id);
  const [input, setInput] = useState(example);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingForm, setSavingForm] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showLogs, setShowLogs] = useState(true);
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const [permissionModalOpen, setPermissionModalOpen] = useState(false);
  const [productSuggestions, setProductSuggestions] = useState([]);
  const [suggestionStep, setSuggestionStep] = useState('product');
  const [suggestionRange, setSuggestionRange] = useState(null);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0);
  const messagesRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const autoCalculationSignatureRef = useRef('');

  const activeConversation = conversations.find((item) => item.id === activeId) || conversations[0];
  const activePermission = permissions[activePermissionIndex] || null;
  const needsPermissionChoice = permissions.length > 1;
  const isPermissionAdmin = Boolean(currentUser?.is_admin);
  const canSend = useMemo(
    () => Boolean(input.trim() && currentUsername && activePermission && !loading),
    [input, currentUsername, activePermission, loading]
  );
  const records = normalizeRecords(activeConversation.formData);
  const taskRows = buildTaskRows(records);
  const taskSummaries = buildTaskSummaries(taskRows);
  const hasDraft = Boolean(activeConversation.formData?.interpretation || records.length);
  const confirmationSignature = useMemo(
    () => JSON.stringify(taskRows.map((row) => [row.key, rowSignature(row)])),
    [taskRows]
  );
  const allRowsConfirmed = Boolean(
    taskRows.length && taskRows.every((row) => activeConversation.rowConfirmations?.[row.key] === rowSignature(row))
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
    activeConversation.formStatus,
    activeConversation.calculationData,
    JSON.stringify(activeConversation.formData),
    loading
  ]);

  useEffect(() => {
    if (!allRowsConfirmed || !activeConversation.sessionId || savingForm) return;
    if (autoCalculationSignatureRef.current === confirmationSignature) return;
    autoCalculationSignatureRef.current = confirmationSignature;
    confirmAll({ source: 'auto' });
  }, [allRowsConfirmed, activeConversation.sessionId, confirmationSignature, savingForm]);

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
    if (suggestionStep !== 'product') {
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
  }, [input, currentUsername, activePermission, loading, suggestionStep]);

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

  function createLog(type, title, detail) {
    return {
      time: new Date().toLocaleTimeString(),
      type,
      title,
      detail
    };
  }

  function updateActiveConversation(updater) {
    setConversations((current) =>
      current.map((conversation) => (conversation.id === activeId ? updater(conversation) : conversation))
    );
  }

  function startNewConversation() {
    const next = createConversation();
    setConversations((current) => [next, ...current]);
    setActiveId(next.id);
    setInput('');
    autoCalculationSignatureRef.current = '';
    clearInputGuidance();
    setSidebarOpen(false);
  }

  function handleInputChange(event) {
    const nextInput = event.target.value;
    const caretIndex = event.target.selectionStart ?? nextInput.length;
    const quantityContext = getQuantityCompletionContext(nextInput, caretIndex);

    setInput(nextInput);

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
      insertAtCaret({ text: suggestion.product_name, range, nextStep: 'quantity' });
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
      setCurrentUsername(data.username || username);
      setCurrentUser(data.user || null);
      setPermissions(nextPermissions);
      setActivePermissionIndex(0);
      const nextConversation = createConversation('营销测算');
      setConversations([nextConversation]);
      setActiveId(nextConversation.id);
      setInput(example);
      autoCalculationSignatureRef.current = '';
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
    setAdminMenuOpen(false);
    setPermissionModalOpen(false);
    clearInputGuidance();
    autoCalculationSignatureRef.current = '';
    const next = createConversation('营销测算');
    setConversations([next]);
    setActiveId(next.id);
  }

  async function sendMessage(event) {
    event?.preventDefault();
    const text = input.trim();
    if (!canSend) return;

    const requestPayload = {
      session_id: activeConversation.sessionId,
      username: currentUsername,
      active_permission: activePermission,
      function_code: DEFAULT_FUNCTION_CODE,
      message: text
    };
    const nextMessages = [...activeConversation.messages, { role: 'user', content: text }];

    updateActiveConversation((conversation) => ({
      ...conversation,
      title: conversation.messages.length === 1 ? titleFromText(text) : conversation.title,
      messages: nextMessages,
      logs: [...conversation.logs, createLog('request', '发送用户消息', requestPayload)]
    }));
    autoCalculationSignatureRef.current = '';
    setInput('');
    clearInputGuidance();
    setLoading(true);

    try {
      const data = await fetchJson(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload)
      });

      updateActiveConversation((conversation) => ({
        ...conversation,
        sessionId: data.session_id,
        messages: [...nextMessages, { role: 'assistant', content: data.assistant_reply || '我拆了一版测算层次，你可以直接在表格里改。' }],
        formData: data.form_data || {},
        calculationData: data.calculation_data || null,
        rowConfirmations: {},
        formStatus: data.status || 'clarifying',
        missingFields: data.missing_fields || [],
        uncertainFields: data.uncertain_fields || [],
        logs: [
          ...conversation.logs,
          createLog('response', '后端逻辑返回', {
            session_id: data.session_id,
            status: data.status,
            active_function: data.active_function,
            active_permission: data.active_permission,
            form_data: data.form_data,
            calculation_data: data.calculation_data,
            missing_fields: data.missing_fields,
            uncertain_fields: data.uncertain_fields,
            parse_error: data.parse_error
          })
        ]
      }));
    } catch (error) {
      updateActiveConversation((conversation) => ({
        ...conversation,
        messages: [...nextMessages, { role: 'assistant', content: `请求失败：${error.message}` }],
        logs: [...conversation.logs, createLog('error', '请求失败', { error: error.message })]
      }));
    } finally {
      setLoading(false);
    }
  }

  function updateRecord(index, key, value) {
    autoCalculationSignatureRef.current = '';
    updateActiveConversation((conversation) => {
      const nextRecords = normalizeRecords(conversation.formData).map((record, recordIndex) =>
        recordIndex === index ? { ...record, [key]: value } : record
      );
      return {
        ...conversation,
        formData: {
          ...conversation.formData,
          records: nextRecords
        }
      };
    });
  }

  function updateRecordPatch(index, patch) {
    autoCalculationSignatureRef.current = '';
    updateActiveConversation((conversation) => {
      const nextRecords = normalizeRecords(conversation.formData).map((record, recordIndex) =>
        recordIndex === index ? { ...record, ...patch } : record
      );
      return {
        ...conversation,
        formData: {
          ...conversation.formData,
          records: nextRecords
        }
      };
    });
  }

  function updateTaskRow(row, field, value) {
    if (field === 'mainProduct') updateRecord(value.recordIndex, 'productName', value.value);
    if (field === 'mainQuantity') updateRecord(value.recordIndex, 'quantity', value.value === '' ? '' : Number(value.value));
    if (field === 'mainUnit') updateRecord(value.recordIndex, 'unit', value.value);
    if (field === 'activity') {
      const nextType = activityToType(value, false);
      if (value === '固投') {
        updateRecordPatch(row.activityRecordIndex, {
          type: nextType,
          productName: '固定投入',
          quantity: '',
          unit: ''
        });
      } else {
        updateRecord(row.activityRecordIndex, 'type', nextType);
      }
    }
    if (field === 'activityTarget') updateRecord(row.activityRecordIndex, 'productName', value);
    if (field === 'activityQuantity') updateRecord(row.activityRecordIndex, 'quantity', value === '' ? '' : Number(value));
    if (field === 'activityUnit') updateRecord(row.activityRecordIndex, 'unit', value);
    if (field === 'amount') updateRecord(row.activityRecordIndex, 'price', value === '' ? null : Number(value));
    if (field === 'note') updateRecord(row.activityRecordIndex, 'note', value);
  }

  function confirmTaskRow(row) {
    updateActiveConversation((conversation) => ({
      ...conversation,
      rowConfirmations: {
        ...(conversation.rowConfirmations || {}),
        [row.key]: rowSignature(row)
      }
    }));
  }

  async function confirmAll({ source = 'manual' } = {}) {
    if (!activeConversation.sessionId) return;
    autoCalculationSignatureRef.current = confirmationSignature;
    setSavingForm(true);
    try {
      const data = await fetchJson(`${API_URL}/api/sessions/${activeConversation.sessionId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ form_data: activeConversation.formData, active_permission: activePermission })
      });

      const nextConfirmations = Object.fromEntries(taskRows.map((row) => [row.key, rowSignature(row)]));

      updateActiveConversation((conversation) => ({
        ...conversation,
        formData: data.form_data || conversation.formData,
        formStatus: data.status || conversation.formStatus,
        calculationData: data.calculation_data || null,
        rowConfirmations: nextConfirmations,
        missingFields: data.missing_fields || [],
        logs: [...conversation.logs, createLog('response', source === 'auto' ? '自动测算完成' : '保存测算草稿', data)]
      }));
    } catch (error) {
      if (source === 'auto') autoCalculationSignatureRef.current = '';
      updateActiveConversation((conversation) => ({
        ...conversation,
        calculationData: {
          ...(conversation.calculationData || {}),
          error: error.message
        },
        logs: [
          ...conversation.logs,
          createLog('error', source === 'auto' ? '自动测算失败' : '保存草稿失败', { error: error.message })
        ]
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

  return (
    <main className={`app-shell ${showLogs ? 'with-logs' : ''}`}>
      <button className="mobile-menu" type="button" onClick={() => setSidebarOpen((value) => !value)} title="打开历史">
        <Menu size={20} />
      </button>

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <Bot size={24} />
          <span>营销测算助手</span>
        </div>

        <button className="new-chat" type="button" onClick={startNewConversation}>
          <Plus size={18} />
          <span>新对话</span>
        </button>

        <nav className="history-list" aria-label="历史对话">
          {conversations.map((conversation) => (
            <button
              className={`history-item ${conversation.id === activeId ? 'active' : ''}`}
              key={conversation.id}
              type="button"
              onClick={() => {
                setActiveId(conversation.id);
                setSidebarOpen(false);
              }}
            >
              <MessageSquare size={16} />
              <span>{conversation.title}</span>
            </button>
          ))}
        </nav>
      </aside>

      <section className="chat-panel">
        <header className="chat-header">
          <h1>营销测算助手</h1>
          {isPermissionAdmin ? (
            <div className="admin-actions">
              <button className="log-toggle admin-trigger" type="button" onClick={() => setAdminMenuOpen((value) => !value)}>
                <span>{showLogs ? '后台日志' : '后台日志'}</span>
                <ChevronDown size={14} />
              </button>
              {adminMenuOpen && (
                <div className="admin-menu">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLogs((value) => !value);
                      setAdminMenuOpen(false);
                    }}
                  >
                    {showLogs ? '隐藏后台日志' : '显示后台日志'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPermissionModalOpen(true);
                      setAdminMenuOpen(false);
                    }}
                  >
                    人员权限变更
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button className="log-toggle" type="button" onClick={() => setShowLogs((value) => !value)}>
              {showLogs ? '隐藏后台日志' : '显示后台日志'}
            </button>
          )}
        </header>

        <div className="permission-banner">
          <div>
            <strong>{currentUser?.display_name || currentUsername}</strong>
            <span>{currentUsername}</span>
            {currentUser?.job_title && <span>{currentUser.job_title}</span>}
          </div>
          <button className="switch-user" type="button" onClick={handleLogout}>
            更换测试账号
          </button>
        </div>

        {activePermission?.has_data_access === 0 && (
          <div className="permission-banner warning">
            <span>当前测试用户无业务部权限，可以继续问 AI，但不会返回测算数据。</span>
          </div>
        )}

        {needsPermissionChoice && (
          <div className="permission-banner">
            <span>请选择本次使用的业务部权限</span>
            <select value={activePermissionIndex} onChange={(event) => setActivePermissionIndex(Number(event.target.value))}>
              {permissions.map((permission, index) => (
                <option value={index} key={`${permission.username}-${permission.business_department || 'all'}-${index}`}>
                  {permission.can_view_all_departments ? '全部业务部' : permission.department_name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="messages" aria-live="polite" onScroll={handleMessagesScroll} ref={messagesRef}>
          {activeConversation.messages.map((message, index) => (
            <article className={`message ${message.role}`} key={`${message.role}-${index}`}>
              <div className="avatar">{message.role === 'user' ? <User size={18} /> : <Bot size={18} />}</div>
              <div className="bubble">{message.content}</div>
            </article>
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

          {hasDraft && (
            <DraftEditor
              formData={activeConversation.formData}
              rows={taskRows}
              summaries={taskSummaries}
              missingFields={activeConversation.missingFields}
              calculationData={activeConversation.calculationData}
              rowConfirmations={activeConversation.rowConfirmations || {}}
              status={activeConversation.formStatus}
              saving={savingForm}
              onChange={updateTaskRow}
              onConfirmRow={confirmTaskRow}
              onConfirmAll={confirmAll}
            />
          )}
          <div className="messages-end" ref={messagesEndRef} />
        </div>

        {showJumpToBottom && (
          <button className="jump-bottom" type="button" onClick={() => scrollToBottom('smooth')}>
            跳到底部
          </button>
        )}

        <form className="composer" onSubmit={sendMessage}>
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
                      chooseGuidanceSuggestion(suggestion);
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
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="给营销测算助手发送消息"
              rows={1}
            />
            <button className="send-button" type="submit" disabled={!canSend} title="发送">
              {loading ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
            </button>
          </div>
        </form>
      </section>

      {showLogs && <LogPanel logs={activeConversation.logs} />}
      {permissionModalOpen && (
        <PermissionManagementModal adminUsername={currentUsername} onClose={() => setPermissionModalOpen(false)} />
      )}
    </main>
  );
}

function LoginScreen({ value, loading, error, onChange, onSubmit }) {
  return (
    <main className="login-screen">
      <form className="login-panel" onSubmit={onSubmit}>
        <div className="login-title">
          <Shield size={22} />
          <h1>营销测算助手</h1>
        </div>
        <label>
          <span>测试 LDAP 账号名</span>
          <input
            autoFocus
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="例如 LIUJUNWEI19"
          />
        </label>
        {error && <p className="login-error">{error}</p>}
        <button type="submit" disabled={loading || !value.trim()}>
          {loading ? <Loader2 size={16} className="spin" /> : <User size={16} />}
          <span>进入测试</span>
        </button>
      </form>
    </main>
  );
}

function PermissionManagementModal({ adminUsername, onClose }) {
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
        setSelectedMap(
          Object.fromEntries(nextUsers.map((user) => [user.username, user.permissions || []]))
        );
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
    <div className="modal-backdrop">
      <section className="permission-modal">
        <header className="modal-header">
          <div>
            <h2>人员权限变更</h2>
            <span>{users.length} 人</span>
          </div>
          <button className="icon-button" type="button" onClick={onClose} title="关闭">
            <X size={18} />
          </button>
        </header>

        {error && <p className="modal-error">{error}</p>}
        {loading ? (
          <div className="modal-loading">
            <Loader2 size={18} className="spin" />
            <span>正在加载</span>
          </div>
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
                {users.map((user) => {
                  const selected = selectedMap[user.username] || [];
                  return (
                    <tr key={user.username}>
                      <td>{user.username}</td>
                      <td>{user.employee_department_name}</td>
                      <td>{user.job_title}</td>
                      <td>
                        <div className="permission-select-cell">
                          <div className="permission-select-actions">
                            <button type="button" onClick={() => updateUserPermissions(user.username, businessDepartments)}>
                              全选
                            </button>
                            <button type="button" onClick={() => updateUserPermissions(user.username, [])}>
                              清空
                            </button>
                          </div>
                          <select
                            multiple
                            value={selected}
                            onChange={(event) =>
                              updateUserPermissions(
                                user.username,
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
                        <button className="row-confirm-button" type="button" onClick={() => savePermissions(user.username)}>
                          {savingLdap === user.username ? '保存中' : '保存'}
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
    </div>
  );
}

function DraftEditor({
  formData,
  rows,
  summaries,
  missingFields,
  calculationData,
  rowConfirmations,
  status,
  saving,
  onChange,
  onConfirmRow,
  onConfirmAll
}) {
  return (
    <section className="draft-card">
      <div className="draft-header">
        <div>
          <h2>请确认我拆分的测算任务</h2>
          <p>{status === 'confirmed' ? '已确认，下面是本地数据库匹配到的产品数据。' : '请先逐行确认，必要时直接修改下方表格。'}</p>
        </div>
        <button className="save-draft" type="button" onClick={onConfirmAll} disabled={saving}>
          {saving ? <Loader2 size={16} className="spin" /> : <CheckCircle2 size={16} />}
          <span>一键确认</span>
        </button>
      </div>

      {summaries?.length > 0 && (
        <div className="interpretation task-summaries">
          {summaries.map((summary) => (
            <strong key={summary.key}>{summary.text}</strong>
          ))}
        </div>
      )}

      <div className="editable-table-wrap">
        <table className="editable-table task-table">
          <thead>
            <tr>
              <th>测算任务</th>
              <th>主产品组</th>
              <th>活动</th>
              <th>活动对象/金额</th>
              <th>活动数量</th>
              <th>确认</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const confirmed = rowConfirmations[row.key] === rowSignature(row);
              return (
              <tr className={confirmed ? 'row-confirmed' : 'row-pending'} key={row.key}>
                <td className="task-no">{row.taskNo ? `任务${row.taskNo}` : ''}</td>
                <td>
                  {row.showMain ? (
                    <div className="main-products">
                      {row.mainProducts.map((mainProduct) => (
                        <div className="main-product-row" key={`${row.groupId}-${mainProduct.recordIndex}`}>
                          <input
                            value={mainProduct.productName}
                            onChange={(event) =>
                              onChange(row, 'mainProduct', { recordIndex: mainProduct.recordIndex, value: event.target.value })
                            }
                          />
                          <input
                            type="number"
                            value={mainProduct.quantity}
                            onChange={(event) =>
                              onChange(row, 'mainQuantity', { recordIndex: mainProduct.recordIndex, value: event.target.value })
                            }
                          />
                          <input
                            value={mainProduct.unit}
                            onChange={(event) =>
                              onChange(row, 'mainUnit', { recordIndex: mainProduct.recordIndex, value: event.target.value })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <span className="blank-cell"> </span>
                  )}
                </td>
                <td>
                  <select value={row.activity} onChange={(event) => onChange(row, 'activity', event.target.value)}>
                    {activityOptions.map((option) => (
                      <option value={option} key={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  {row.activity === '固投' || row.activity === '随量' ? (
                    <input type="number" value={row.amount} onChange={(event) => onChange(row, 'amount', event.target.value)} />
                  ) : (
                    <input value={row.activityTarget} onChange={(event) => onChange(row, 'activityTarget', event.target.value)} />
                  )}
                </td>
                <td>
                  {row.activity === '固投' ? (
                    <span className="blank-cell">-</span>
                  ) : (
                    <div className="inline-fields">
                      <input
                        type="number"
                        value={row.activityQuantity}
                        onChange={(event) => onChange(row, 'activityQuantity', event.target.value)}
                      />
                      <input value={row.activityUnit} onChange={(event) => onChange(row, 'activityUnit', event.target.value)} />
                    </div>
                  )}
                </td>
                <td>
                  <button
                    className={`row-confirm-button ${confirmed ? 'confirmed' : ''}`}
                    type="button"
                    onClick={() => onConfirmRow(row)}
                  >
                    {confirmed ? '已确认' : '确认'}
                  </button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {missingFields?.length > 0 && (
        <div className="draft-warning">
          <strong>还需要确认：</strong>
          <span>{missingFields.join('、')}</span>
        </div>
      )}

      {calculationData && <CalculationDataPanel data={calculationData} status={status} />}
    </section>
  );
}

function CalculationDataPanel({ data, status }) {
  const results = Array.isArray(data?.results) ? data.results : [];
  const calculation = data?.marketing_calculation;
  const groups = Array.isArray(calculation?.groups) ? calculation.groups : [];
  const warnings = [
    data?.error,
    data?.warning,
    ...(Array.isArray(calculation?.warnings) ? calculation.warnings : [])
  ].filter(Boolean);
  const canShowCalculation = status === 'confirmed' && groups.length > 0 && !data?.error;
  const metricRows = [
    ['销量（件）', 'quantityCases', false],
    ['销量（KL）', 'quantityKl', false],
    ['毛利（元）', 'grossProfit', true],
    ['本次增投费用', 'currentInvestment', true],
    ['直折（元）', 'directDiscount', true],
    ['事后折（元）', 'postDiscount', true],
    ['奖盖费用（元）', 'capFee', true],
    ['扫码费用（元）', 'scanFee', true],
    ['投入前边际收益（元）', 'preInvestmentMargin', true],
    ['边际收益（元）', 'margin', true],
    ['固定费用（元）', 'fixedFee', true],
    ['包装物收支（元）', 'packageIncomeExpense', true],
    ['销售利润（元）', 'salesProfit', true],
    ['单箱利润（元/件）', 'profitPerCase', false],
    ['单箱投入', 'investmentPerCase', false]
  ];

  return (
    <section className="calculation-data">
      <div className="calculation-data-title">
        <Database size={16} />
        <strong>{canShowCalculation ? '测算结果' : '本地数据库产品数值'}</strong>
        <span>{data.source_table}</span>
      </div>

      {warnings.map((warning, index) => (
        <p className="calculation-data-error" key={`${warning}-${index}`}>
          {warning}
        </p>
      ))}

      {status !== 'confirmed' && !data?.error && (
        <p className="calculation-data-empty">全部蓝色确认完成后会自动开始测算。</p>
      )}

      {canShowCalculation && (
        <div className="calculation-result-list">
          {groups.map((group, groupIndex) => {
            const lines = Array.isArray(group.lines) ? group.lines : [];
            return (
              <article className="calculation-result" key={group.groupId || groupIndex}>
                <div className="calculation-result-header">
                  <h3>测算任务{groupIndex + 1}</h3>
                  <span>合计销量 {formatCalculationValue(group.totals?.quantityCases)} 件 / {formatCalculationValue(group.totals?.quantityKl)} KL</span>
                </div>
                {lines.length ? (
                  <div className="calculation-table-wrap">
                    <table className="calculation-table">
                      <thead>
                        <tr>
                          <th>项目</th>
                          {lines.map((line, lineIndex) => (
                            <th key={`${line.productName}-${lineIndex}`}>
                              {line.shortName || line.productName}
                              {line.role === 'gift' ? '（赠酒销量）' : '（正常销量）'}
                            </th>
                          ))}
                          <th>合计</th>
                          <th>千升数</th>
                        </tr>
                      </thead>
                      <tbody>
                        {metricRows.map(([label, field, showPerKl]) => (
                          <tr key={field}>
                            <td className="metric-name">{label}</td>
                            {lines.map((line, lineIndex) => (
                              <td className={valueClassName(line[field])} key={`${field}-${lineIndex}`}>
                                {formatCalculationValue(line[field])}
                              </td>
                            ))}
                            <td className={valueClassName(group.totals?.[field])}>{formatCalculationValue(group.totals?.[field])}</td>
                            <td className={showPerKl ? valueClassName(group.perKl?.[field]) : ''}>
                              {showPerKl ? formatCalculationValue(group.perKl?.[field]) : ''}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="calculation-data-error">当前任务没有可测算的产品行，请检查产品名称、数量和物资匹配。</p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {results.length === 0 ? (
        <p className="calculation-data-empty">暂无产品需要检索。</p>
      ) : (
        <details className="source-data-details" open={!canShowCalculation}>
          <summary>物资匹配明细</summary>
        <div className="product-result-list">
          {results.map((result) => (
            <article className="product-result" key={result.product_name}>
              <h3>{result.product_name}</h3>
              {result.matches?.length ? (
                result.matches.map((match, index) => (
                  <dl className="value-grid" key={`${result.product_name}-${index}`}>
                    {Object.entries(match)
                      .filter(([, value]) => isPlainValue(value))
                      .map(([key, value]) => (
                        <div className="value-item" key={key}>
                          <dt>{key}</dt>
                          <dd>{formatCellValue(value)}</dd>
                        </div>
                      ))}
                  </dl>
                ))
              ) : (
                <p className="calculation-data-empty">未匹配到产品数据。</p>
              )}
            </article>
          ))}
        </div>
        </details>
      )}
    </section>
  );
}

function LogPanel({ logs }) {
  return (
    <aside className="log-panel">
      <div className="log-header">
        <h2>后台日志</h2>
        <span>{logs.length} 条</span>
      </div>
      <div className="log-list">
        {logs.length ? (
          logs.map((log, index) => (
            <section className={`log-item ${log.type}`} key={`${log.time}-${index}`}>
              <div className="log-title">
                <strong>{log.title}</strong>
                <span>{log.time}</span>
              </div>
              <pre>{JSON.stringify(log.detail, null, 2)}</pre>
            </section>
          ))
        ) : (
          <p className="empty-log">发送消息后，这里会显示后台逻辑运行过程。</p>
        )}
      </div>
    </aside>
  );
}

createRoot(document.getElementById('root')).render(<App />);
