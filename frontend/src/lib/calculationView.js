export const activityOptions = ['待确认', '搭赠', '固投', '随量'];

export function recordToActivity(record) {
  if (!record) return '待确认';
  if (record.type?.includes('赠品')) return '搭赠';
  if (record.type?.includes('固定投入')) return '固投';
  if (record.type?.includes('随量')) return '随量';
  return '待确认';
}

export function activityToType(activity, isMain = false) {
  if (activity === '搭赠') return isMain ? '搭赠中的主售卖产品' : '搭赠中的赠品产品';
  if (activity === '固投') return '固定投入中的主售卖产品';
  if (activity === '随量') return '随量中的主售卖产品';
  return '待确认';
}

export function normalizeRecords(formData = {}) {
  if (!formData) return [];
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

export function buildTaskRows(records) {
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
      unit: record.unit || '件',
      manual: Boolean(record.manual)
    }));
    const groupCanDelete = group.records.every(({ record }) => record.manual);

    entries.forEach((entry, rowIndex) => {
      const activity = mainIndexSet.has(entry.index) && activityEntries.length ? '待确认' : recordToActivity(entry.record);
      rows.push({
        key: `${group.groupId}-${entry.index}-${rowIndex}`,
        taskNo: rowIndex === 0 ? groupIndex + 1 : '',
        groupId: group.groupId,
        mainProducts,
        activityRecordIndex: entry.index,
        showMain: rowIndex === 0,
        manual: Boolean(entry.record.manual),
        groupCanDelete,
        activity,
        activityTarget: activity === '固投' ? '' : entry.record.productName || '',
        activityQuantity: activity === '固投' ? '' : (entry.record.quantity ?? ''),
        activityUnit: activity === '固投' ? '' : entry.record.unit || '件',
        amount: activity === '固投' || activity === '随量' ? (entry.record.price ?? '') : '',
        note: entry.record.note || '',
        needsConfirmation: entry.record.needsConfirmation
      });
    });
  });

  return rows;
}

export function formatQuantity(quantity, unit) {
  if (quantity === undefined || quantity === null || quantity === '') return '';
  return `${quantity}${unit || ''}`;
}

export function buildTaskSummaries(rows) {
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
      text: `测算任务${index + 1}：当 ${mainText || '待确认主产品'} 时，会同时进行 ${activities || '待确认活动'}。`
    };
  });
}

export function isPlainValue(value) {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value);
}

export function formatCellValue(value) {
  if (value === null || value === undefined || value === '') return '-';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function formatCalculationValue(value, empty = '-') {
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

export function valueClassName(value) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) return '';
  if (numberValue < 0) return 'negative-value';
  if (numberValue > 0) return 'positive-value';
  return '';
}
