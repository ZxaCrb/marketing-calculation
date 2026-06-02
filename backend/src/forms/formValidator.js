function isBlank(value) {
  return value === undefined || value === null || value === '';
}

function isFixedInvestmentRecord(record) {
  return String(record?.type || '').includes('固定投入');
}

export function validateForm(functionCode, formData = {}) {
  if (functionCode === 'product_query') {
    const missing = [];
    if (isBlank(formData.product_name_raw)) missing.push('产品名称');
    return {
      missingFields: missing,
      status: missing.length ? 'clarifying' : 'confirming'
    };
  }

  const records = Array.isArray(formData.records) ? formData.records : [];
  if (records.length) {
    const missing = [];
    records.forEach((record, index) => {
      const label = `第 ${index + 1} 行`;
      if (isFixedInvestmentRecord(record)) {
        if (isBlank(record.price)) missing.push(`${label} 固定投入金额`);
        if (isBlank(record.groupId)) missing.push(`${label} 测算任务`);
        if (record.needsConfirmation) missing.push(`${label} 需要确认`);
        return;
      }
      if (isBlank(record.productName)) missing.push(`${label} 产品名称`);
      if (isBlank(record.type) || record.type === '待确认') missing.push(`${label} 行为类型`);
      if (isBlank(record.quantity)) missing.push(`${label} 数量`);
      if (isBlank(record.groupId)) missing.push(`${label} 测算任务`);
      if (record.needsConfirmation) missing.push(`${label} 需要确认`);
    });

    return {
      missingFields: [...new Set(missing)],
      status: missing.length ? 'clarifying' : 'confirming'
    };
  }

  const missing = [];
  const items = Array.isArray(formData.items) ? formData.items : [];
  const fixedCosts = Array.isArray(formData.fixed_costs) ? formData.fixed_costs : [];

  if (!items.length && !fixedCosts.length) {
    missing.push('测算内容');
  }

  items.forEach((item, index) => {
    const label = `第 ${index + 1} 个产品`;
    if (isBlank(item.product_name_raw)) missing.push(`${label} 产品名称`);
    if (isBlank(item.quantity)) missing.push(`${label} 数量`);
    if (isBlank(item.unit)) missing.push(`${label} 单位`);
    if (isBlank(item.behavior_code)) missing.push(`${label} 行为`);
  });

  fixedCosts.forEach((cost, index) => {
    if (isBlank(cost.amount)) missing.push(`第 ${index + 1} 个固定投入金额`);
  });

  return {
    missingFields: missing,
    status: missing.length ? 'clarifying' : 'confirming'
  };
}
