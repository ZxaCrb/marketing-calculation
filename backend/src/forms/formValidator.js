function isBlank(value) {
  return value === undefined || value === null || value === '';
}

function isFixedInvestmentRecord(record) {
  return String(record?.type || '').includes('\u56fa\u5b9a\u6295\u5165');
}

export function validateForm(functionCode, formData = {}) {
  const records = Array.isArray(formData.records) ? formData.records : [];
  if (records.length) {
    const missing = [];
    records.forEach((record, index) => {
      const label = `\u7b2c ${index + 1} \u884c`;
      if (isFixedInvestmentRecord(record)) {
        if (isBlank(record.price)) missing.push(`${label} \u56fa\u5b9a\u6295\u5165\u91d1\u989d`);
        if (isBlank(record.groupId)) missing.push(`${label} \u6d4b\u7b97\u4efb\u52a1`);
        if (record.needsConfirmation) missing.push(`${label} \u9700\u8981\u786e\u8ba4`);
        return;
      }
      if (isBlank(record.productName)) missing.push(`${label} \u4ea7\u54c1\u540d\u79f0`);
      if (isBlank(record.type) || record.type === '\u5f85\u786e\u8ba4') missing.push(`${label} \u884c\u4e3a\u7c7b\u578b`);
      if (isBlank(record.quantity)) missing.push(`${label} \u6570\u91cf`);
      if (isBlank(record.groupId)) missing.push(`${label} \u6d4b\u7b97\u4efb\u52a1`);
      if (record.needsConfirmation) missing.push(`${label} \u9700\u8981\u786e\u8ba4`);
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
    missing.push('\u6d4b\u7b97\u5185\u5bb9');
  }

  items.forEach((item, index) => {
    const label = `\u7b2c ${index + 1} \u4e2a\u4ea7\u54c1`;
    if (isBlank(item.product_name_raw)) missing.push(`${label} \u4ea7\u54c1\u540d\u79f0`);
    if (isBlank(item.quantity)) missing.push(`${label} \u6570\u91cf`);
    if (isBlank(item.unit)) missing.push(`${label} \u5355\u4f4d`);
    if (isBlank(item.behavior_code)) missing.push(`${label} \u884c\u4e3a`);
  });

  fixedCosts.forEach((cost, index) => {
    if (isBlank(cost.amount)) missing.push(`\u7b2c ${index + 1} \u4e2a\u56fa\u5b9a\u6295\u5165\u91d1\u989d`);
  });

  return {
    missingFields: missing,
    status: missing.length ? 'clarifying' : 'confirming'
  };
}
