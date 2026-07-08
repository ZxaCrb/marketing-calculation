import { config } from '../config.js';
import { getConnection } from './mysql.js';
import { getTableColumns, parseTableReference, quoteIdentifier, resolveTableReference } from './tableUtils.js';

const PRODUCT_NAME_COLUMNS = [
  'standard_name',
  'alias_name',
  'product_name',
  'productName',
  'name',
  '产品名称',
  '产品简称',
  '6位码',
  '产品名',
  '商品名称',
  '品名'
];

const DEPARTMENT_CODE_COLUMNS = ['department_code', 'departmentCode', '部门编码', '部门代码'];
const BUSINESS_DEPARTMENT_COLUMNS = ['业务部', 'business_department', 'businessDepartment', 'department_name', 'departmentName'];
const STATUS_COLUMNS = ['status', '状态'];
const EFFECTIVE_START_COLUMNS = ['effective_start', 'effectiveStart', '生效日期', '开始日期'];
const EFFECTIVE_END_COLUMNS = ['effective_end', 'effectiveEnd', '失效日期', '结束日期'];
const NOISY_SEARCH_TERMS = new Set(['瓶', '听', '罐', '支', '件', '箱', 'ml', 'ML', '毫升', '铝瓶', '玻瓶']);

const CANONICAL_PRODUCT_COLUMNS = {
  salesArea: '\u9500\u552e\u5927\u533a',
  businessDepartment: '\u4e1a\u52a1\u90e8',
  code: '6\u4f4d\u7801',
  name: '\u4ea7\u54c1\u540d\u79f0',
  shortName: '\u4ea7\u54c1\u7b80\u79f0'
};

function pickColumns(columns, candidates) {
  const columnSet = new Set(columns);
  return candidates.filter((column) => columnSet.has(column));
}

function isTextColumn(column) {
  return /char|text|json|enum|set/i.test(column.Type);
}

function uniqueValues(values) {
  return [...new Set(values.filter(Boolean))];
}

function isFixedInvestmentPlaceholder(value) {
  return ['固定投入', '固投'].includes(String(value || '').trim());
}

function normalizeProductKeyword(keyword) {
  return String(keyword || '')
    .trim()
    .replace(/[×xX]/g, '*')
    .replace(/\s+/g, '');
}

export function normalizeProductKeywordForLookup(keyword) {
  return normalizeProductKeyword(keyword)
    .replace(/[\u00d7]/g, '*')
    .replace(/(\d{2,4}?)(12|24|15|10|6|4|3|2|1)([\u74f6\u542c\u7f50])/gu, '$1*$2$3')
    .replace(/41\.6%/g, '41.67%');
}

function extractSearchTerms(keyword) {
  const normalized = normalizeProductKeyword(keyword);
  const terms = [];

  terms.push(...normalized.match(/[\p{Script=Han}]+/gu) || []);
  terms.push(...normalized.match(/[A-Za-z]+/g) || []);
  terms.push(...normalized.match(/\d+(?:\.\d+)?/g) || []);

  return uniqueValues(
    terms
      .map((term) => term.trim())
      .filter((term) => term.length >= 2)
      .filter((term) => !NOISY_SEARCH_TERMS.has(term))
  );
}

function buildAnyColumnLikeClause(columns) {
  return `(${columns.map((column) => `${quoteIdentifier(column)} LIKE ?`).join(' OR ')})`;
}

function applyPermissionFilter({ where, params, columnNames, activePermission }) {
  if (activePermission && !activePermission.has_data_access) {
    return false;
  }

  const businessDepartmentColumn = pickColumns(columnNames, BUSINESS_DEPARTMENT_COLUMNS)[0];
  const departmentCodeColumn = pickColumns(columnNames, DEPARTMENT_CODE_COLUMNS)[0];
  if (!activePermission?.can_view_all_departments) {
    if (businessDepartmentColumn && activePermission?.business_department) {
      where.push(`${quoteIdentifier(businessDepartmentColumn)} = ?`);
      params.push(activePermission.business_department);
    } else if (departmentCodeColumn && activePermission?.department_code) {
      where.push(`${quoteIdentifier(departmentCodeColumn)} = ?`);
      params.push(activePermission.department_code);
    } else {
      return false;
    }
  }

  return true;
}

function getCanonicalColumn(columnNames, key) {
  const canonical = CANONICAL_PRODUCT_COLUMNS[key];
  return columnNames.includes(canonical) ? canonical : null;
}

function getProductCandidateValue(row, columnName) {
  if (!columnName) return '';
  const value = row?.[columnName];
  return value === undefined || value === null ? '' : String(value).trim();
}

function leadingHanText(value) {
  return String(value || '').match(/^[\p{Script=Han}]+/u)?.[0] || '';
}

function numericTerms(value) {
  return String(value || '').match(/\d+(?:\.\d+)?/g) || [];
}

function scoreProductCandidate(rawName, candidate) {
  const normalizedRaw = normalizeProductKeywordForLookup(rawName);
  const normalizedShort = normalizeProductKeywordForLookup(candidate.short_name);
  const normalizedName = normalizeProductKeywordForLookup(candidate.product_name);
  const rawPrefix = leadingHanText(normalizedRaw);
  const candidatePrefix = leadingHanText(normalizedShort) || leadingHanText(normalizedName);
  let score = 0;

  if (normalizedRaw && [normalizedShort, normalizedName, candidate.product_code].includes(normalizedRaw)) score += 100;
  if (rawPrefix && candidatePrefix === rawPrefix) score += 50;
  if (rawPrefix && (normalizedShort.includes(rawPrefix) || normalizedName.includes(rawPrefix))) score += 25;

  const candidateNumbers = new Set([...numericTerms(normalizedShort), ...numericTerms(normalizedName)]);
  numericTerms(normalizedRaw).forEach((term) => {
    if (candidateNumbers.has(term)) score += 8;
  });

  if (normalizedShort.includes(normalizedRaw) || normalizedRaw.includes(normalizedShort)) score += 20;
  return score;
}

function mapProductCandidate({ row, columnNames, rawName, matchType }) {
  const candidate = {
    product_code: getProductCandidateValue(row, getCanonicalColumn(columnNames, 'code')),
    product_name: getProductCandidateValue(row, getCanonicalColumn(columnNames, 'name')),
    short_name: getProductCandidateValue(row, getCanonicalColumn(columnNames, 'shortName')),
    business_department: getProductCandidateValue(row, getCanonicalColumn(columnNames, 'businessDepartment')),
    sales_area: getProductCandidateValue(row, getCanonicalColumn(columnNames, 'salesArea')),
    match_type: matchType
  };
  return {
    ...candidate,
    display_name: candidate.short_name || candidate.product_name || candidate.product_code,
    score: scoreProductCandidate(rawName, candidate)
  };
}

function uniqueProductCandidates(candidates) {
  const seen = new Set();
  return candidates.filter((candidate) => {
    const key = [
      candidate.product_code,
      candidate.short_name,
      candidate.product_name,
      candidate.business_department
    ].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function getProductTableColumnNames() {
  const conn = await getConnection();
  try {
    const tableRef = await resolveTableReference(conn, parseTableReference(config.productDataTable));
    const columns = await getTableColumns(conn, tableRef);
    return columns.map((column) => column.name);
  } finally {
    await conn.end();
  }
}

async function searchExactCalculationProducts({ keyword, activePermission, limit = 8 }) {
  const productName = String(keyword || '').trim();
  if (!productName) return [];

  const conn = await getConnection();
  try {
    const tableRef = await resolveTableReference(conn, parseTableReference(config.productDataTable));
    const columns = await getTableColumns(conn, tableRef);
    const columnNames = columns.map((column) => column.name);
    const exactColumns = uniqueValues(
      [
        getCanonicalColumn(columnNames, 'shortName'),
        getCanonicalColumn(columnNames, 'name'),
        getCanonicalColumn(columnNames, 'code')
      ].filter(Boolean)
    );
    if (!exactColumns.length) return [];

    const where = [`(${exactColumns.map((column) => `${quoteIdentifier(column)} = ?`).join(' OR ')})`];
    const params = exactColumns.map(() => productName);
    if (
      !applyPermissionFilter({
        where,
        params,
        columnNames,
        activePermission
      })
    ) {
      return [];
    }

    params.push(Number(limit));
    const [rows] = await conn.query(
      `
      SELECT *
      FROM ${tableRef.quotedName}
      WHERE ${where.join(' AND ')}
      LIMIT ?
      `,
      params
    );
    return rows;
  } finally {
    await conn.end();
  }
}

async function buildProductResolution({ productName, activePermission, limit = 8 }) {
  const rawName = String(productName || '').trim();
  const normalizedName = normalizeProductKeywordForLookup(rawName);
  const columnNames = await getProductTableColumnNames();
  const toCandidates = (rows, matchType) =>
    rows.map((row) => mapProductCandidate({ row, columnNames, rawName, matchType }));

  const exactCandidates = toCandidates(
    await searchExactCalculationProducts({ keyword: rawName, activePermission, limit }),
    'exact'
  );
  if (exactCandidates.length === 1) {
    return {
      raw_name: rawName,
      normalized_name: normalizedName,
      status: 'auto_confirmed',
      match_type: 'exact',
      selected_candidate: exactCandidates[0],
      candidates: exactCandidates
    };
  }
  if (exactCandidates.length > 1) {
    return {
      raw_name: rawName,
      normalized_name: normalizedName,
      status: 'needs_confirmation',
      match_type: 'exact_ambiguous',
      selected_candidate: null,
      candidates: uniqueProductCandidates(exactCandidates)
        .sort((left, right) => right.score - left.score)
        .slice(0, limit)
    };
  }

  const normalizedCandidates =
    normalizedName && normalizedName !== rawName
      ? toCandidates(
          await searchExactCalculationProducts({ keyword: normalizedName, activePermission, limit }),
          'normalized_exact'
        )
      : [];
  if (normalizedCandidates.length === 1) {
    return {
      raw_name: rawName,
      normalized_name: normalizedName,
      status: 'auto_confirmed',
      match_type: 'normalized_exact',
      selected_candidate: normalizedCandidates[0],
      candidates: normalizedCandidates
    };
  }
  if (normalizedCandidates.length > 1) {
    return {
      raw_name: rawName,
      normalized_name: normalizedName,
      status: 'needs_confirmation',
      match_type: 'normalized_exact',
      selected_candidate: null,
      candidates: uniqueProductCandidates(normalizedCandidates)
        .sort((left, right) => right.score - left.score)
        .slice(0, limit)
    };
  }

  const fuzzyCandidates = toCandidates(
    await searchCalculationProducts({
      keyword: normalizedName || rawName,
      activePermission,
      limit: limit * 2
    }),
    'fuzzy'
  );
  const candidates = uniqueProductCandidates(fuzzyCandidates)
    .sort((left, right) => right.score - left.score)
    .slice(0, limit);

  // 模糊匹配始终需要用户确认，确保显示数据库中的产品简称
  if (candidates.length >= 1) {
    return {
      raw_name: rawName,
      normalized_name: normalizedName,
      status: 'needs_confirmation',
      match_type: 'fuzzy',
      selected_candidate: null,
      candidates
    };
  }

  return {
    raw_name: rawName,
    normalized_name: normalizedName,
    status: 'missing',
    match_type: 'missing',
    selected_candidate: null,
    candidates: []
  };
}

function findConfirmedResolution(productName, confirmedResolutions = []) {
  const normalizedName = normalizeProductKeywordForLookup(productName);
  return confirmedResolutions.find((resolution) => {
    if (!['auto_confirmed', 'confirmed'].includes(String(resolution?.status || ''))) return false;
    const candidate = resolution?.selected_candidate;
    if (!candidate) return false;
    return [
      resolution.raw_name,
      candidate.short_name,
      candidate.display_name,
      candidate.product_name,
      candidate.product_code
    ].some((value) => normalizeProductKeywordForLookup(value) === normalizedName);
  });
}

export async function resolveCalculationProductChoices({
  productNames,
  activePermission,
  confirmedResolutions = [],
  limit = 8
}) {
  const uniqueProductNames = uniqueValues((productNames || []).map((productName) => String(productName || '').trim()));
  const resolutions = [];
  for (const productName of uniqueProductNames) {
    const confirmedResolution = findConfirmedResolution(productName, confirmedResolutions);
    if (confirmedResolution) {
      resolutions.push({
        ...confirmedResolution,
        raw_name: productName,
        normalized_name: normalizeProductKeywordForLookup(productName)
      });
      continue;
    }
    resolutions.push(await buildProductResolution({ productName, activePermission, limit }));
  }
  return resolutions;
}

export async function getCalculationProductBySelection({ selectedCandidate, activePermission }) {
  if (!selectedCandidate || typeof selectedCandidate !== 'object') return [];

  const conn = await getConnection();
  try {
    const tableRef = await resolveTableReference(conn, parseTableReference(config.productDataTable));
    const columns = await getTableColumns(conn, tableRef);
    const columnNames = columns.map((column) => column.name);
    const identityParts = [
      [getCanonicalColumn(columnNames, 'shortName'), selectedCandidate.short_name],
      [getCanonicalColumn(columnNames, 'name'), selectedCandidate.product_name],
      [getCanonicalColumn(columnNames, 'code'), selectedCandidate.product_code],
      [getCanonicalColumn(columnNames, 'businessDepartment'), selectedCandidate.business_department],
      [getCanonicalColumn(columnNames, 'salesArea'), selectedCandidate.sales_area]
    ].filter(([column, value]) => column && String(value || '').trim());

    if (!identityParts.some(([column]) => column === getCanonicalColumn(columnNames, 'shortName'))) return [];

    const where = identityParts.map(([column]) => `${quoteIdentifier(column)} = ?`);
    const params = identityParts.map(([, value]) => String(value).trim());
    if (!applyPermissionFilter({ where, params, columnNames, activePermission })) return [];

    const [rows] = await conn.query(
      `
      SELECT *
      FROM ${tableRef.quotedName}
      WHERE ${where.join(' AND ')}
      `,
      params
    );
    return rows;
  } finally {
    await conn.end();
  }
}

export function getCalculationProductNamesForForm(formData = {}) {
  const records = Array.isArray(formData?.records) ? formData.records : [];
  return [
    ...new Set(
      records
        .map((record) => String(record?.productName || '').trim())
        .filter((productName) => productName && !isFixedInvestmentPlaceholder(productName))
    )
  ];
}

export async function searchCalculationProducts({ keyword, activePermission, limit = 5 }) {
  const productName = String(keyword || '').trim();
  if (!productName) return [];

  const conn = await getConnection();
  try {
    const tableRef = await resolveTableReference(conn, parseTableReference(config.productDataTable));
    const columns = await getTableColumns(conn, tableRef);
    if (!columns.length) return [];

    const columnNames = columns.map((column) => column.name);
    const productColumns = pickColumns(columnNames, PRODUCT_NAME_COLUMNS);
    const textColumns = columns.filter(isTextColumn).map((column) => column.name);
    const searchableColumns = productColumns.length ? productColumns : textColumns.slice(0, 8);
    if (!searchableColumns.length) return [];

    const searchTerms = extractSearchTerms(productName);
    const where = [];
    const params = [];

    if (searchTerms.length) {
      where.push(`(${buildAnyColumnLikeClause(searchableColumns)} OR (${searchTerms.map(() => buildAnyColumnLikeClause(searchableColumns)).join(' AND ')}))`);
      params.push(...searchableColumns.map(() => `%${normalizeProductKeyword(productName)}%`));
      searchTerms.forEach((term) => {
        params.push(...searchableColumns.map(() => `%${term}%`));
      });
    } else {
      where.push(buildAnyColumnLikeClause(searchableColumns));
      params.push(...searchableColumns.map(() => `%${productName}%`));
    }

    const statusColumn = pickColumns(columnNames, STATUS_COLUMNS)[0];
    if (statusColumn) {
      where.push(`(${quoteIdentifier(statusColumn)} IS NULL OR ${quoteIdentifier(statusColumn)} IN ('active', '启用', '有效'))`);
    }

    if (
      !applyPermissionFilter({
        where,
        params,
        columnNames,
        activePermission
      })
    ) {
      return [];
    }

    const effectiveStartColumn = pickColumns(columnNames, EFFECTIVE_START_COLUMNS)[0];
    const effectiveEndColumn = pickColumns(columnNames, EFFECTIVE_END_COLUMNS)[0];
    if (effectiveStartColumn) where.push(`${quoteIdentifier(effectiveStartColumn)} <= CURDATE()`);
    if (effectiveEndColumn) {
      where.push(`(${quoteIdentifier(effectiveEndColumn)} IS NULL OR ${quoteIdentifier(effectiveEndColumn)} >= CURDATE())`);
    }

    params.push(Number(limit));
    const [rows] = await conn.query(
      `
      SELECT *
      FROM ${tableRef.quotedName}
      WHERE ${where.join(' AND ')}
      LIMIT ?
      `,
      params
    );
    return rows;
  } finally {
    await conn.end();
  }
}

export async function suggestCalculationProducts({ keyword, activePermission, limit = 8 }) {
  const productName = String(keyword || '').trim();
  if (productName.length < 2) return [];

  const conn = await getConnection();
  try {
    const tableRef = await resolveTableReference(conn, parseTableReference(config.productDataTable));
    const columns = await getTableColumns(conn, tableRef);
    if (!columns.length) return [];

    const columnNames = columns.map((column) => column.name);
    const productColumns = pickColumns(columnNames, PRODUCT_NAME_COLUMNS);
    if (!productColumns.length) return [];

    const nameColumn = productColumns.includes('产品名称') ? '产品名称' : productColumns[0];
    const codeColumn = columnNames.includes('6位码') ? '6位码' : null;
    const shortNameColumn = columnNames.includes('产品简称') ? '产品简称' : null;
    const businessDepartmentColumn = pickColumns(columnNames, BUSINESS_DEPARTMENT_COLUMNS)[0];
    const salesAreaColumn = getCanonicalColumn(columnNames, 'salesArea');
    const searchableColumns = uniqueValues([nameColumn, shortNameColumn, codeColumn].filter(Boolean));
    const where = [];
    const params = [];

    const searchKeywords = uniqueValues([productName, normalizeProductKeywordForLookup(productName)]);
    where.push(`(${searchKeywords.map(() => buildAnyColumnLikeClause(searchableColumns)).join(' OR ')})`);
    searchKeywords.forEach((keyword) => {
      params.push(...searchableColumns.map(() => `%${keyword}%`));
    });

    if (
      !applyPermissionFilter({
        where,
        params,
        columnNames,
        activePermission
      })
    ) {
      return [];
    }

    const selectFields = [
      `${quoteIdentifier(nameColumn)} AS product_name`,
      codeColumn ? `${quoteIdentifier(codeColumn)} AS product_code` : `NULL AS product_code`,
      shortNameColumn ? `${quoteIdentifier(shortNameColumn)} AS short_name` : `NULL AS short_name`,
      businessDepartmentColumn ? `${quoteIdentifier(businessDepartmentColumn)} AS business_department` : `NULL AS business_department`,
      salesAreaColumn ? `${quoteIdentifier(salesAreaColumn)} AS sales_area` : `NULL AS sales_area`
    ];

    const rankKeyword = normalizeProductKeywordForLookup(productName);
    const rankCases = [];
    const rankParams = [];
    const addRankCase = (column, comparison, value, rank) => {
      if (!column) return;
      rankCases.push(`WHEN ${quoteIdentifier(column)} ${comparison} ? THEN ${rank}`);
      rankParams.push(value);
    };
    addRankCase(shortNameColumn, '=', rankKeyword, 0);
    addRankCase(nameColumn, '=', rankKeyword, 0);
    addRankCase(codeColumn, '=', rankKeyword, 0);
    addRankCase(shortNameColumn, 'LIKE', `${rankKeyword}%`, 1);
    addRankCase(nameColumn, 'LIKE', `${rankKeyword}%`, 2);
    addRankCase(codeColumn, 'LIKE', `${rankKeyword}%`, 2);

    const groupFields = ['product_name', 'product_code', 'short_name', 'business_department', 'sales_area'];
    const [rows] = await conn.query(
      `
      SELECT ${selectFields.join(', ')}
      FROM ${tableRef.quotedName}
      WHERE ${where.join(' AND ')}
      GROUP BY ${groupFields.join(', ')}
      ORDER BY
        CASE ${rankCases.join(' ')} ELSE 3 END,
        short_name,
        product_name
      LIMIT ?
      `,
      [...params, ...rankParams, Number(limit)]
    );

    return rows;
  } finally {
    await conn.end();
  }
}

export async function listCalculationBusinessDepartments() {
  const conn = await getConnection();
  try {
    const tableRef = await resolveTableReference(conn, parseTableReference(config.productDataTable));
    const columns = await getTableColumns(conn, tableRef);
    const columnNames = columns.map((column) => column.name);
    const businessDepartmentColumn = pickColumns(columnNames, BUSINESS_DEPARTMENT_COLUMNS)[0];
    if (!businessDepartmentColumn) return [];

    const [rows] = await conn.query(
      `
      SELECT DISTINCT ${quoteIdentifier(businessDepartmentColumn)} AS business_department
      FROM ${tableRef.quotedName}
      WHERE ${quoteIdentifier(businessDepartmentColumn)} IS NOT NULL
        AND TRIM(${quoteIdentifier(businessDepartmentColumn)}) <> ''
      ORDER BY ${quoteIdentifier(businessDepartmentColumn)}
      `
    );
    return rows.map((row) => row.business_department).filter(Boolean);
  } finally {
    await conn.end();
  }
}

export async function lookupCalculationDataForForm({ formData, activePermission }) {
  const productNames = getCalculationProductNamesForForm(formData);

  const productResolutions = await resolveCalculationProductChoices({
    productNames,
    activePermission,
    confirmedResolutions: Array.isArray(formData?.productResolutions) ? formData.productResolutions : []
  });
  const resolutionByRawName = new Map(productResolutions.map((resolution) => [resolution.raw_name, resolution]));
  const results = [];
  for (const productName of productNames) {
    const resolution = resolutionByRawName.get(productName);
    const isConfirmed = ['auto_confirmed', 'confirmed'].includes(String(resolution?.status || ''));
    const selectedCandidate = isConfirmed ? resolution?.selected_candidate : null;
    const selectedName =
      selectedCandidate?.short_name || selectedCandidate?.display_name || selectedCandidate?.product_name || '';
    const lookupName = String(selectedName || productName).trim();
    results.push({
      product_name: lookupName,
      raw_product_name: productName,
      resolved_product_name: lookupName === productName ? null : lookupName,
      product_selection: selectedCandidate,
      matches: selectedCandidate
        ? await getCalculationProductBySelection({ selectedCandidate, activePermission })
        : []
    });
  }
  return {
    source_table: config.productDataTable,
    results,
    product_resolutions: productResolutions
  };
}
