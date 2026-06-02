import { config } from '../config.js';
import { getConnection } from './mysql.js';
import { listCalculationBusinessDepartments } from './productRepository.js';
import { parseTableReference, quoteIdentifier, resolveTableReference } from './tableUtils.js';

const EMPLOYEE_COLUMNS = {
  displayName: '中文姓名',
  employeeId: '员工 ID',
  ldap: 'LDAP账户名',
  departmentName: '部门名称',
  jobTitle: '职务名称'
};

const SYSTEM_PERMISSION_TABLE = 'user_business_permissions';
const SYSTEM_OVERRIDE_TABLE = 'user_permission_overrides';

function normalizeLdap(value) {
  return String(value || '').trim().toLowerCase();
}

function isSuperAdmin(username) {
  return config.superAdminUsernames.includes(normalizeLdap(username));
}

function normalizeBusinessDepartments(values) {
  return [...new Set((values || []).map((value) => String(value || '').trim()).filter(Boolean))];
}

function toPermission({
  username,
  employee = null,
  businessDepartment = null,
  canViewAllDepartments = false,
  source = 'none',
  hasDataAccess = true
}) {
  return {
    username,
    display_name: employee?.display_name || username,
    employee_id: employee?.employee_id || null,
    employee_department_name: employee?.department_name || null,
    job_title: employee?.job_title || null,
    department_code: businessDepartment,
    department_name: businessDepartment || (canViewAllDepartments ? '全部业务部' : '无权限'),
    business_department: businessDepartment,
    role: canViewAllDepartments ? 'admin' : 'user',
    can_view_all_departments: canViewAllDepartments ? 1 : 0,
    is_admin: canViewAllDepartments ? 1 : 0,
    has_data_access: hasDataAccess ? 1 : 0,
    permission_source: source
  };
}

async function getEmployeeTableRef(conn) {
  return resolveTableReference(conn, parseTableReference(config.employeeInfoTable));
}

async function ensurePermissionTables(conn) {
  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(SYSTEM_OVERRIDE_TABLE)} (
      ldap VARCHAR(80) PRIMARY KEY,
      updated_by VARCHAR(80) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await conn.query(`
    CREATE TABLE IF NOT EXISTS ${quoteIdentifier(SYSTEM_PERMISSION_TABLE)} (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ldap VARCHAR(80) NOT NULL,
      business_department VARCHAR(120) NOT NULL,
      updated_by VARCHAR(80) NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uk_user_business_permission (ldap, business_department),
      INDEX idx_user_business_permission_ldap (ldap)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function findEmployeeByLdap(conn, username) {
  const ldap = String(username || '').trim();
  if (!ldap) return null;

  const tableRef = await getEmployeeTableRef(conn);
  const [rows] = await conn.query(
    `
    SELECT
      ${quoteIdentifier(EMPLOYEE_COLUMNS.displayName)} AS display_name,
      ${quoteIdentifier(EMPLOYEE_COLUMNS.employeeId)} AS employee_id,
      ${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)} AS username,
      ${quoteIdentifier(EMPLOYEE_COLUMNS.departmentName)} AS department_name,
      ${quoteIdentifier(EMPLOYEE_COLUMNS.jobTitle)} AS job_title
    FROM ${tableRef.quotedName}
    WHERE LOWER(${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)}) = LOWER(?)
    LIMIT 1
    `,
    [ldap]
  );
  return rows[0] || null;
}

async function listManualPermissionRows(conn, username) {
  await ensurePermissionTables(conn);
  const ldap = normalizeLdap(username);
  const [overrideRows] = await conn.query(
    `SELECT ldap FROM ${quoteIdentifier(SYSTEM_OVERRIDE_TABLE)} WHERE ldap = ? LIMIT 1`,
    [ldap]
  );
  const [permissionRows] = await conn.query(
    `
    SELECT business_department
    FROM ${quoteIdentifier(SYSTEM_PERMISSION_TABLE)}
    WHERE ldap = ?
    ORDER BY business_department
    `,
    [ldap]
  );
  return {
    hasOverride: Boolean(overrideRows.length),
    businessDepartments: permissionRows.map((row) => row.business_department).filter(Boolean)
  };
}

function inferBusinessDepartmentsFromEmployee(employee, allBusinessDepartments) {
  const departmentName = String(employee?.department_name || '');
  if (!departmentName) return [];

  const matches = allBusinessDepartments
    .filter((businessDepartment) => departmentName.includes(businessDepartment))
    .sort((left, right) => right.length - left.length || left.localeCompare(right, 'zh-Hans-CN'));

  if (!matches.length) return [];
  const maxLength = matches[0].length;
  return matches.filter((match) => match.length === maxLength);
}

export async function listUsers() {
  const conn = await getConnection();
  try {
    const tableRef = await getEmployeeTableRef(conn);
    const [rows] = await conn.query(
      `
      SELECT
        ${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)} AS username,
        ${quoteIdentifier(EMPLOYEE_COLUMNS.displayName)} AS display_name,
        ${quoteIdentifier(EMPLOYEE_COLUMNS.departmentName)} AS employee_department_name,
        ${quoteIdentifier(EMPLOYEE_COLUMNS.jobTitle)} AS job_title
      FROM ${tableRef.quotedName}
      WHERE ${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)} IS NOT NULL
        AND TRIM(${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)}) <> ''
      ORDER BY ${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)}
      `
    );
    return rows;
  } finally {
    await conn.end();
  }
}

export async function getUserPermissions(username) {
  const normalizedUsername = normalizeLdap(username);
  const conn = await getConnection();
  try {
    const employee = await findEmployeeByLdap(conn, username);

    if (isSuperAdmin(username)) {
      return [
        toPermission({
          username: normalizedUsername,
          employee,
          canViewAllDepartments: true,
          source: 'super_admin'
        })
      ];
    }

    if (!employee) {
      return [
        toPermission({
          username: normalizedUsername,
          source: 'employee_not_found',
          hasDataAccess: false
        })
      ];
    }

    const manual = await listManualPermissionRows(conn, username);
    const manualDepartments = normalizeBusinessDepartments(manual.businessDepartments);
    if (manual.hasOverride) {
      if (!manualDepartments.length) {
        return [
          toPermission({
            username: normalizedUsername,
            employee,
            source: 'manual',
            hasDataAccess: false
          })
        ];
      }
      return manualDepartments.map((businessDepartment) =>
        toPermission({
          username: normalizedUsername,
          employee,
          businessDepartment,
          source: 'manual'
        })
      );
    }

    const inferredDepartments = inferBusinessDepartmentsFromEmployee(employee, await listCalculationBusinessDepartments());
    if (!inferredDepartments.length) {
      return [
        toPermission({
          username: normalizedUsername,
          employee,
          source: 'auto',
          hasDataAccess: false
        })
      ];
    }

    return inferredDepartments.map((businessDepartment) =>
      toPermission({
        username: normalizedUsername,
        employee,
        businessDepartment,
        source: 'auto'
      })
    );
  } finally {
    await conn.end();
  }
}

export async function validateActivePermission(username, requestedPermission) {
  const permissions = await getUserPermissions(username);
  const requestedBusinessDepartment = String(requestedPermission?.business_department || requestedPermission?.department_name || '').trim();

  if (permissions.some((permission) => permission.can_view_all_departments)) {
    return permissions[0];
  }

  const availablePermissions = permissions.filter((permission) => permission.has_data_access);
  if (!availablePermissions.length) {
    return permissions[0] || toPermission({ username: normalizeLdap(username), hasDataAccess: false });
  }

  if (requestedBusinessDepartment) {
    const matched = availablePermissions.find((permission) => permission.business_department === requestedBusinessDepartment);
    if (matched) return matched;
  }

  return availablePermissions[0];
}

export async function listPermissionUsers() {
  const conn = await getConnection();
  try {
    await ensurePermissionTables(conn);
    const tableRef = await getEmployeeTableRef(conn);
    const [employees] = await conn.query(
      `
      SELECT
        ${quoteIdentifier(EMPLOYEE_COLUMNS.displayName)} AS display_name,
        ${quoteIdentifier(EMPLOYEE_COLUMNS.employeeId)} AS employee_id,
        ${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)} AS username,
        ${quoteIdentifier(EMPLOYEE_COLUMNS.departmentName)} AS employee_department_name,
        ${quoteIdentifier(EMPLOYEE_COLUMNS.jobTitle)} AS job_title
      FROM ${tableRef.quotedName}
      WHERE ${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)} IS NOT NULL
        AND TRIM(${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)}) <> ''
      ORDER BY ${quoteIdentifier(EMPLOYEE_COLUMNS.ldap)}
      `
    );

    const [manualRows] = await conn.query(
      `
      SELECT ldap, business_department
      FROM ${quoteIdentifier(SYSTEM_PERMISSION_TABLE)}
      ORDER BY ldap, business_department
      `
    );
    const [overrideRows] = await conn.query(`SELECT ldap FROM ${quoteIdentifier(SYSTEM_OVERRIDE_TABLE)}`);
    const overrideSet = new Set(overrideRows.map((row) => row.ldap));
    const manualMap = new Map();
    manualRows.forEach((row) => {
      if (!manualMap.has(row.ldap)) manualMap.set(row.ldap, []);
      manualMap.get(row.ldap).push(row.business_department);
    });
    const allBusinessDepartments = await listCalculationBusinessDepartments();

    return employees.map((employee) => ({
      ...employee,
      username: normalizeLdap(employee.username),
      permissions: overrideSet.has(normalizeLdap(employee.username))
        ? manualMap.get(normalizeLdap(employee.username)) || []
        : inferBusinessDepartmentsFromEmployee(
            {
              department_name: employee.employee_department_name
            },
            allBusinessDepartments
          )
    }));
  } finally {
    await conn.end();
  }
}

export async function saveUserBusinessPermissions({ ldap, businessDepartments, updatedBy }) {
  const normalizedLdap = normalizeLdap(ldap);
  const normalizedUpdatedBy = normalizeLdap(updatedBy);
  const departments = normalizeBusinessDepartments(businessDepartments);

  const conn = await getConnection();
  try {
    await ensurePermissionTables(conn);
    await conn.beginTransaction();
    await conn.query(
      `
      INSERT INTO ${quoteIdentifier(SYSTEM_OVERRIDE_TABLE)} (ldap, updated_by)
      VALUES (?, ?)
      ON DUPLICATE KEY UPDATE updated_by = VALUES(updated_by)
      `,
      [normalizedLdap, normalizedUpdatedBy]
    );
    await conn.query(`DELETE FROM ${quoteIdentifier(SYSTEM_PERMISSION_TABLE)} WHERE ldap = ?`, [normalizedLdap]);

    if (departments.length) {
      await conn.query(
        `
        INSERT INTO ${quoteIdentifier(SYSTEM_PERMISSION_TABLE)} (ldap, business_department, updated_by)
        VALUES ?
        `,
        [departments.map((department) => [normalizedLdap, department, normalizedUpdatedBy])]
      );
    }

    await conn.commit();
    return { ldap: normalizedLdap, permissions: departments };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    await conn.end();
  }
}

export function assertPermissionAdmin(username) {
  if (!isSuperAdmin(username)) {
    const error = new Error('Only permission administrators can perform this operation.');
    error.statusCode = 403;
    throw error;
  }
}
