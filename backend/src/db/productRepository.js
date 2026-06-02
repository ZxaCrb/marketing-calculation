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

function isFixedInvestmentRecord(record) {
  return String(record?.type || '').includes('固定投入');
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
    const searchableColumns = uniqueValues([nameColumn, shortNameColumn, codeColumn].filter(Boolean));
    const where = [];
    const params = [];
    const searchTerms = extractSearchTerms(productName);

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
      businessDepartmentColumn ? `${quoteIdentifier(businessDepartmentColumn)} AS business_department` : `NULL AS business_department`
    ];

    params.push(Number(limit));
    const [rows] = await conn.query(
      `
      SELECT ${selectFields.join(', ')}
      FROM ${tableRef.quotedName}
      WHERE ${where.join(' AND ')}
      GROUP BY product_name, product_code, short_name, business_department
      ORDER BY
        CASE WHEN ${quoteIdentifier(nameColumn)} LIKE ? THEN 0 ELSE 1 END,
        ${quoteIdentifier(nameColumn)}
      LIMIT ?
      `,
      [...params.slice(0, -1), `${normalizeProductKeyword(productName)}%`, params.at(-1)]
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
  const records = Array.isArray(formData?.records) ? formData.records : [];
  const productNames = [
    ...new Set(
      records
        .map((record) => String(record?.productName || '').trim())
        .filter((productName, index) => {
          const record = records[index];
          return productName && !isFixedInvestmentPlaceholder(productName) && !isFixedInvestmentRecord(record);
        })
    )
  ];

  const results = [];
  for (const productName of productNames) {
    results.push({
      product_name: productName,
      matches: await searchCalculationProducts({ keyword: productName, activePermission })
    });
  }
  return {
    source_table: config.productDataTable,
    results
  };
}
