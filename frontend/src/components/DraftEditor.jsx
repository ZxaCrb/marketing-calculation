import { useEffect, useId, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, Loader2 } from 'lucide-react';
import {
  activityOptions,
  formatCalculationValue,
  valueClassName
} from '../lib/calculationView.js';
import { API_URL, fetchJson } from '../lib/api.js';

export function DraftEditor({
  rows,
  summaries,
  missingFields,
  productResolutions,
  calculationData,
  status,
  currentUsername,
  activePermission,
  saving,
  onChange,
  onAddGroup,
  onAddMainProduct,
  onAddActivity,
  onDeleteRecord,
  onDeleteGroup,
  onResolveProductChoice,
  onConfirmAll
}) {
  const pendingProductResolutions = (productResolutions || []).filter(isProductResolutionPending);
  const canEditActivity = !pendingProductResolutions.length;

  return (
    <section className="draft-card">
      <div className="draft-header">
        <div>
          <h2>请填写测算任务</h2>
          <p>{status === 'confirmed' ? '已测算，下面是本地数据库匹配到的产品数据。' : '请直接修改下方表格，填写完成后开始测算。'}</p>
        </div>
        <div className="draft-actions">
          <button className="draft-secondary-button" type="button" onClick={onAddGroup}>
            新增主产品组
          </button>
          <button className="save-draft" type="button" onClick={onConfirmAll} disabled={saving || !canEditActivity}>
            {saving ? <Loader2 size={16} className="spin" /> : <CheckCircle2 size={16} />}
            <span>开始测算</span>
          </button>
        </div>
      </div>

      <ProductResolutionPanel resolutions={productResolutions} onResolveProductChoice={onResolveProductChoice} />

      {canEditActivity && summaries?.length > 0 && (
        <div className="interpretation task-summaries">
          {summaries.map((summary) => (
            <strong key={summary.key}>{summary.text}</strong>
          ))}
        </div>
      )}

      {canEditActivity ? (
        <div className="editable-table-wrap">
        <table className="editable-table task-table">
          <colgroup>
            <col className="task-no-col" />
            <col className="main-products-col" />
            <col className="activity-col" />
            <col className="activity-target-col" />
            <col className="activity-quantity-col" />
            <col className="delete-col" />
          </colgroup>
          <thead>
            <tr>
              <th>测算任务</th>
              <th>主产品+销量</th>
              <th>销售活动</th>
              <th>活动对应产品/金额</th>
              <th>活动对应数量</th>
              <th aria-label="操作"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const canDeleteRow = row.manual || (row.showMain && row.groupCanDelete);
              return (
                <tr className="row-pending" key={row.key}>
                  <td className="task-no">{row.taskNo ? `任务${row.taskNo}` : ''}</td>
                  <td>
                    {row.showMain ? (
                      <div className="main-products">
                        {row.mainProducts.map((mainProduct) => (
                          <div className="main-product-row" key={`${row.groupId}-${mainProduct.recordIndex}`}>
                            <ProductNameInput
                              value={mainProduct.productName}
                              currentUsername={currentUsername}
                              activePermission={activePermission}
                              onChange={(event) =>
                                onChange(row, 'mainProduct', { recordIndex: mainProduct.recordIndex, value: event.target.value })
                              }
                            />
                            <input
                              type="text"
                              inputMode="decimal"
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
                            {mainProduct.manual && !row.groupCanDelete && (
                              <button
                                className="inline-delete-button"
                                type="button"
                                onClick={() => onDeleteRecord?.(mainProduct.recordIndex)}
                              >
                                删除
                              </button>
                            )}
                          </div>
                        ))}
                        <div className="task-group-actions">
                          <button type="button" onClick={() => onAddMainProduct?.(row.groupId)}>
                            新增主产品
                          </button>
                          <button type="button" onClick={() => onAddActivity?.(row.groupId)}>
                            新增销售活动
                          </button>
                        </div>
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
                      <input
                        type="text"
                        inputMode="decimal"
                        value={row.amount}
                        onChange={(event) => onChange(row, 'amount', event.target.value)}
                      />
                    ) : (
                      <ProductNameInput
                        value={row.activityTarget}
                        currentUsername={currentUsername}
                        activePermission={activePermission}
                        onChange={(event) => onChange(row, 'activityTarget', event.target.value)}
                      />
                    )}
                  </td>
                  <td>
                    {row.activity === '固投' ? (
                      <span className="blank-cell">-</span>
                    ) : (
                      <div className="inline-fields">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={row.activityQuantity}
                          onChange={(event) => onChange(row, 'activityQuantity', event.target.value)}
                        />
                        <input value={row.activityUnit} onChange={(event) => onChange(row, 'activityUnit', event.target.value)} />
                      </div>
                    )}
                  </td>
                  <td>
                    {canDeleteRow ? (
                      <button
                        className="row-delete-button"
                        type="button"
                        onClick={() =>
                          row.showMain && row.groupCanDelete
                            ? onDeleteGroup?.(row.groupId)
                            : onDeleteRecord?.(row.activityRecordIndex)
                        }
                      >
                        {row.showMain && row.groupCanDelete ? '删除组' : '删除'}
                      </button>
                    ) : (
                      <span className="blank-cell">-</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      ) : (
        <div className="draft-warning">
          <strong>请先确认产品名称</strong>
          <span>产品确认完成后再核对销售活动和销量。</span>
        </div>
      )}

      {canEditActivity && missingFields?.length > 0 && (
        <div className="draft-warning">
          <strong>还需要填写：</strong>
          <span>{missingFields.join('、')}</span>
        </div>
      )}

      {canEditActivity && status === 'confirmed' && calculationData && (
        <CalculationDataPanel data={calculationData} status={status} />
      )}
    </section>
  );
}

function isProductResolutionConfirmed(resolution) {
  return ['auto_confirmed', 'confirmed'].includes(String(resolution?.status || ''));
}

function isProductResolutionPending(resolution) {
  return ['needs_confirmation', 'missing'].includes(String(resolution?.status || ''));
}

function candidateTitle(candidate) {
  return candidate?.display_name || candidate?.short_name || candidate?.product_name || candidate?.product_code || '';
}

function candidateMeta(candidate) {
  return [candidate?.product_code, candidate?.business_department, candidate?.sales_area].filter(Boolean).join(' · ');
}

function suggestionValue(suggestion) {
  return suggestion?.short_name || suggestion?.display_name || suggestion?.product_name || suggestion?.product_code || '';
}

function suggestionLabel(suggestion) {
  const primary = suggestionValue(suggestion);
  return [
    suggestion?.product_name && suggestion.product_name !== primary ? suggestion.product_name : '',
    suggestion?.product_code,
    suggestion?.business_department,
    suggestion?.sales_area
  ]
    .filter(Boolean)
    .join(' · ');
}

function ProductNameInput({ value, currentUsername, activePermission, onChange }) {
  const listId = useId();
  const [suggestions, setSuggestions] = useState([]);
  const [requestState, setRequestState] = useState('idle');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const query = String(value || '').trim();
    if (query.length < 2 || !currentUsername || !activePermission) {
      setSuggestions([]);
      setRequestState('idle');
      setActiveIndex(-1);
      return undefined;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setRequestState('loading');
      try {
        const data = await fetchJson(`${API_URL}/api/product-suggestions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            username: currentUsername,
            active_permission: activePermission,
            query
          })
        });
        setSuggestions(data.suggestions || []);
        setRequestState('success');
        setActiveIndex(-1);
      } catch (error) {
        if (error?.name === 'AbortError') return;
        setSuggestions([]);
        setRequestState('error');
        setActiveIndex(-1);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, currentUsername, activePermission]);

  function selectSuggestion(suggestion) {
    const nextValue = suggestionValue(suggestion);
    if (!nextValue) return;
    onChange?.({ target: { value: nextValue } });
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!suggestions.length) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (current + 1) % suggestions.length);
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
    }
    if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
    }
  }

  const query = String(value || '').trim();
  const showSuggestions = open && query.length >= 2;

  return (
    <div className="product-name-input">
      <input
        value={value}
        role="combobox"
        aria-autocomplete="list"
        aria-controls={showSuggestions ? listId : undefined}
        aria-expanded={showSuggestions}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        onChange={(event) => {
          setOpen(true);
          setActiveIndex(-1);
          onChange?.(event);
        }}
      />
      {showSuggestions && (
        <div className="product-name-suggestions" id={listId} role="listbox">
          {requestState === 'loading' && <p className="product-name-suggestion-state">正在查询产品…</p>}
          {requestState === 'error' && (
            <p className="product-name-suggestion-state error">产品联想加载失败，请稍后重试。</p>
          )}
          {requestState === 'success' && !suggestions.length && (
            <p className="product-name-suggestion-state">没有找到相关产品。</p>
          )}
          {suggestions.map((suggestion, index) => {
            const optionValue = suggestionValue(suggestion);
            if (!optionValue) return null;
            return (
              <button
                type="button"
                role="option"
                aria-selected={index === activeIndex}
                className={index === activeIndex ? 'active' : ''}
                key={`${optionValue}-${suggestion.product_code || ''}-${suggestion.business_department || ''}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectSuggestion(suggestion)}
              >
                <strong>{optionValue}</strong>
                <span>{suggestionLabel(suggestion)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProductResolutionPanel({ resolutions = [], onResolveProductChoice }) {
  const [manualNames, setManualNames] = useState({});
  if (!Array.isArray(resolutions) || !resolutions.length) return null;
  const visibleResolutions = resolutions.filter(
    (resolution) => isProductResolutionPending(resolution) || isProductResolutionConfirmed(resolution)
  );
  if (!visibleResolutions.length) return null;
  const confirmedCount = visibleResolutions.filter(isProductResolutionConfirmed).length;

  return (
    <section className="product-resolution-panel">
      <div className="product-resolution-title">
        <strong>产品名称确认</strong>
        <span>{confirmedCount}/{visibleResolutions.length}</span>
      </div>
      <div className="product-resolution-list">
        {visibleResolutions.map((resolution) => {
          const rawName = String(resolution.raw_name || '').trim();
          const selectedCandidate = resolution.selected_candidate;
          const confirmed = isProductResolutionConfirmed(resolution);
          const candidates = Array.isArray(resolution.candidates) ? resolution.candidates : [];
          const manualValue = manualNames[rawName] ?? rawName;

          return (
            <article className={`product-resolution ${confirmed ? 'confirmed' : ''}`} key={rawName}>
              <div className="product-resolution-question">
                {confirmed ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                <div>
                  <strong>{rawName}</strong>
                  {confirmed && selectedCandidate ? (
                    <span>
                      {resolution.status === 'auto_confirmed' ? '已自动匹配' : '已匹配'}：{candidateTitle(selectedCandidate)}
                    </span>
                  ) : (
                    <span>您输入的问题中，产品：{rawName}，是否是指以下产品？</span>
                  )}
                </div>
              </div>

              {!confirmed && candidates.length > 0 && (
                <div className="product-resolution-options">
                  {candidates.map((candidate) => (
                    <button
                      type="button"
                      key={`${rawName}-${candidate.product_code || candidateTitle(candidate)}`}
                      onClick={() => onResolveProductChoice?.(rawName, candidate)}
                    >
                      <span>{candidateTitle(candidate)}</span>
                      <small>{candidateMeta(candidate) || candidate.product_name}</small>
                    </button>
                  ))}
                </div>
              )}

              {!confirmed && !candidates.length && (
                <div className="product-resolution-manual">
                  <input
                    value={manualValue}
                    onChange={(event) =>
                      setManualNames((current) => ({
                        ...current,
                        [rawName]: event.target.value
                      }))
                    }
                  />
                  <button
                    type="button"
                    disabled={!String(manualValue || '').trim()}
                    onClick={() => onResolveProductChoice?.(rawName, String(manualValue || '').trim())}
                  >
                    确认
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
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
        <strong>测算结果</strong>
      </div>

      {warnings.map((warning, index) => (
        <p className="calculation-data-error" key={`${warning}-${index}`}>
          {warning}
        </p>
      ))}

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

      {results.length === 0 && <p className="calculation-data-empty">暂无产品需要检索。</p>}
    </section>
  );
}
