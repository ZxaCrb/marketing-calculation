const TAX_RATE = 1.13;

const FIELD_MAP = {
  invoicePrice: '开票价',
  z: 'Z',
  s: 'S',
  w: 'W',
  directDiscount: '直折',
  postDiscount: '事后折',
  capFee: '奖盖费',
  scanFee: '扫码费',
  fixedFee: '固定费用',
  packageIncomeExpense: '包装物收支',
  giftPrice: '赠酒价格',
  conversion: '转换'
};

function toNumber(value, fallback = 0) {
  if (value === null || value === undefined || value === '') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function round2(value) {
  const number = toNumber(value);
  return Math.round((number + Number.EPSILON) * 100) / 100;
}

function safeDivide(numerator, denominator) {
  const divisor = toNumber(denominator);
  if (!divisor) return 0;
  return toNumber(numerator) / divisor;
}

function isFixedInvestmentPlaceholder(value) {
  return ['固定投入', '固投'].includes(String(value || '').trim());
}

function isSharedFixedInvestmentRecord(record) {
  const type = String(record?.type || '');
  const productName = String(record?.productName || '').trim();
  return type.includes('固定投入') && (!productName || isFixedInvestmentPlaceholder(productName));
}

function isGiftRecord(record) {
  const type = String(record?.type || '');
  return type.includes('赠品') || type.includes('赠酒');
}

function isVariableInvestmentRecord(record) {
  return String(record?.type || '').includes('随量');
}

function hasProductFixedInvestment(record) {
  const type = String(record?.type || '');
  const productName = String(record?.productName || '').trim();
  return type.includes('固定投入') && productName && !isFixedInvestmentPlaceholder(productName);
}

function productKey(value) {
  return String(value || '').trim();
}

function buildProductMatchMap(calculationData = {}) {
  const map = new Map();
  const warnings = [];

  for (const result of calculationData.results || []) {
    const key = productKey(result.product_name);
    const matches = Array.isArray(result.matches) ? result.matches : [];
    if (!key) continue;
    if (matches.length !== 1) {
      warnings.push(`${key} 精确取数结果为 ${matches.length} 条，已停止该产品测算`);
      continue;
    }
    map.set(key, matches[0]);
  }

  return { map, warnings };
}

function getProductField(productData, fieldKey) {
  return toNumber(productData?.[FIELD_MAP[fieldKey]]);
}

function calculateProductLine({ record, productData, role, currentInvestment }) {
  const quantityCases = toNumber(record.quantity);
  const conversion = getProductField(productData, 'conversion');
  const quantityKl = safeDivide(quantityCases, conversion);
  const invoicePrice = getProductField(productData, 'invoicePrice');
  const z = getProductField(productData, 'z');
  const s = getProductField(productData, 's');
  const w = getProductField(productData, 'w');

  const grossProfit = quantityCases * (invoicePrice / TAX_RATE - z - s - w);
  const directDiscount = (quantityCases * getProductField(productData, 'directDiscount')) / TAX_RATE;
  const postDiscount = (quantityCases * getProductField(productData, 'postDiscount')) / TAX_RATE;
  const capFee = (quantityCases * getProductField(productData, 'capFee')) / TAX_RATE;
  const scanFee = (quantityCases * getProductField(productData, 'scanFee')) / TAX_RATE;
  const preInvestmentMargin = grossProfit - directDiscount - postDiscount - capFee - scanFee;
  const margin = preInvestmentMargin - currentInvestment;
  const fixedFee = quantityCases * getProductField(productData, 'fixedFee');
  const packageIncomeExpense = quantityCases * getProductField(productData, 'packageIncomeExpense');
  const salesProfit = margin - fixedFee - packageIncomeExpense;

  return {
    role,
    productName: record.productName,
    sourceProductName: productData?.产品名称 || '',
    productCode: productData?.['6位码'] || '',
    shortName: productData?.产品简称 || '',
    businessDepartment: productData?.业务部 || '',
    quantityCases,
    quantityKl,
    grossProfit,
    currentInvestment,
    directDiscount,
    postDiscount,
    capFee,
    scanFee,
    preInvestmentMargin,
    margin,
    fixedFee,
    packageIncomeExpense,
    salesProfit,
    profitPerCase: safeDivide(salesProfit, quantityCases),
    investmentPerCase: safeDivide(currentInvestment + directDiscount + postDiscount + capFee + scanFee, quantityCases)
  };
}

function sumLines(lines, fieldName) {
  return lines.reduce((sum, line) => sum + toNumber(line[fieldName]), 0);
}

function roundLine(line) {
  return {
    ...line,
    quantityCases: round2(line.quantityCases),
    quantityKl: round2(line.quantityKl),
    grossProfit: round2(line.grossProfit),
    currentInvestment: round2(line.currentInvestment),
    directDiscount: round2(line.directDiscount),
    postDiscount: round2(line.postDiscount),
    capFee: round2(line.capFee),
    scanFee: round2(line.scanFee),
    preInvestmentMargin: round2(line.preInvestmentMargin),
    margin: round2(line.margin),
    fixedFee: round2(line.fixedFee),
    packageIncomeExpense: round2(line.packageIncomeExpense),
    salesProfit: round2(line.salesProfit),
    profitPerCase: round2(line.profitPerCase),
    investmentPerCase: round2(line.investmentPerCase)
  };
}

function buildRawTotals(lines) {
  const quantityCases = sumLines(lines, 'quantityCases');
  const quantityKl = sumLines(lines, 'quantityKl');
  const grossProfit = sumLines(lines, 'grossProfit');
  const currentInvestment = sumLines(lines, 'currentInvestment');
  const directDiscount = sumLines(lines, 'directDiscount');
  const postDiscount = sumLines(lines, 'postDiscount');
  const capFee = sumLines(lines, 'capFee');
  const scanFee = sumLines(lines, 'scanFee');
  const preInvestmentMargin = sumLines(lines, 'preInvestmentMargin');
  const margin = sumLines(lines, 'margin');
  const fixedFee = sumLines(lines, 'fixedFee');
  const packageIncomeExpense = sumLines(lines, 'packageIncomeExpense');
  const salesProfit = sumLines(lines, 'salesProfit');

  return {
    quantityCases,
    quantityKl,
    grossProfit,
    currentInvestment,
    directDiscount,
    postDiscount,
    capFee,
    scanFee,
    preInvestmentMargin,
    margin,
    fixedFee,
    packageIncomeExpense,
    salesProfit,
    profitPerCase: safeDivide(salesProfit, quantityCases),
    investmentPerCase: safeDivide(currentInvestment + directDiscount + postDiscount + capFee + scanFee, quantityCases)
  };
}

function roundTotals(totals) {
  return {
    ...totals,
    quantityCases: round2(totals.quantityCases),
    quantityKl: round2(totals.quantityKl),
    grossProfit: round2(totals.grossProfit),
    currentInvestment: round2(totals.currentInvestment),
    directDiscount: round2(totals.directDiscount),
    postDiscount: round2(totals.postDiscount),
    capFee: round2(totals.capFee),
    scanFee: round2(totals.scanFee),
    preInvestmentMargin: round2(totals.preInvestmentMargin),
    margin: round2(totals.margin),
    fixedFee: round2(totals.fixedFee),
    packageIncomeExpense: round2(totals.packageIncomeExpense),
    salesProfit: round2(totals.salesProfit),
    profitPerCase: round2(totals.profitPerCase),
    investmentPerCase: round2(totals.investmentPerCase)
  };
}

function buildPerKl(totals) {
  return {
    grossProfit: round2(safeDivide(totals.grossProfit, totals.quantityKl)),
    currentInvestment: round2(safeDivide(totals.currentInvestment, totals.quantityKl)),
    directDiscount: round2(safeDivide(totals.directDiscount, totals.quantityKl)),
    postDiscount: round2(safeDivide(totals.postDiscount, totals.quantityKl)),
    capFee: round2(safeDivide(totals.capFee, totals.quantityKl)),
    scanFee: round2(safeDivide(totals.scanFee, totals.quantityKl)),
    preInvestmentMargin: round2(safeDivide(totals.preInvestmentMargin, totals.quantityKl)),
    margin: round2(safeDivide(totals.margin, totals.quantityKl)),
    fixedFee: round2(safeDivide(totals.fixedFee, totals.quantityKl)),
    packageIncomeExpense: round2(safeDivide(totals.packageIncomeExpense, totals.quantityKl)),
    salesProfit: round2(safeDivide(totals.salesProfit, totals.quantityKl))
  };
}

function groupRecords(records) {
  const groups = new Map();
  records.forEach((record, index) => {
    const groupId = record.groupId || `group_${index + 1}`;
    if (!groups.has(groupId)) groups.set(groupId, []);
    groups.get(groupId).push(record);
  });
  return [...groups.entries()].map(([groupId, groupRecords]) => ({ groupId, records: groupRecords }));
}

function calculateGroup({ groupId, records, productMatches }) {
  const warnings = [];
  const sharedFixedInvestmentTotal = records
    .filter(isSharedFixedInvestmentRecord)
    .reduce((sum, record) => sum + toNumber(record.price), 0);
  const productRecords = records.filter((record) => productKey(record.productName) && !isSharedFixedInvestmentRecord(record));
  const normalRecords = productRecords.filter((record) => !isGiftRecord(record));
  const fixedAllocationBase = normalRecords.reduce((sum, record) => sum + toNumber(record.quantity), 0);

  const rawLines = [];
  productRecords.forEach((record) => {
    const productData = productMatches.get(productKey(record.productName));
    if (!productData) {
      warnings.push(`${record.productName} 缺少物资数据，未参与测算`);
      return;
    }

    const quantityCases = toNumber(record.quantity);
    const role = isGiftRecord(record) ? 'gift' : 'normal';
    let currentInvestment = 0;

    if (role === 'gift') {
      currentInvestment = (quantityCases * getProductField(productData, 'giftPrice')) / TAX_RATE;
    } else {
      if (isVariableInvestmentRecord(record)) {
        currentInvestment += (toNumber(record.price) * quantityCases) / TAX_RATE;
      }
      if (hasProductFixedInvestment(record)) {
        currentInvestment += toNumber(record.price) / TAX_RATE;
      }
      if (sharedFixedInvestmentTotal && fixedAllocationBase) {
        currentInvestment += (sharedFixedInvestmentTotal * safeDivide(quantityCases, fixedAllocationBase)) / TAX_RATE;
      }
    }

    rawLines.push(calculateProductLine({ record, productData, role, currentInvestment }));
  });

  const rawTotals = buildRawTotals(rawLines);
  const totals = roundTotals(rawTotals);
  return {
    groupId,
    lines: rawLines.map(roundLine),
    totals,
    perKl: buildPerKl(rawTotals),
    warnings
  };
}

export function calculateMarketingScenario({ formData = {}, calculationData = {} }) {
  const records = Array.isArray(formData.records) ? formData.records : [];
  const { map: productMatches, warnings } = buildProductMatchMap(calculationData);

  const groups = groupRecords(records).map((group) => calculateGroup({ ...group, productMatches }));
  return {
    taxRate: TAX_RATE,
    rounding: '2 decimals',
    groups,
    warnings: [...warnings, ...groups.flatMap((group) => group.warnings)]
  };
}
