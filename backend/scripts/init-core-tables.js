import mysql from 'mysql2/promise';
import 'dotenv/config';

const config = {
  host: process.env.MYSQL_HOST || 'localhost',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'MARKETING-CALCULATION',
  charset: 'utf8mb4',
  multipleStatements: true
};

const conn = await mysql.createConnection(config);
await conn.query('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci');

await conn.query(`
CREATE TABLE IF NOT EXISTS user_permissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  display_name VARCHAR(100) NOT NULL,
  department_code VARCHAR(50) NULL,
  department_name VARCHAR(100) NULL,
  role ENUM('user','department_admin','admin') NOT NULL DEFAULT 'user',
  can_view_all_departments TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_user_permissions_department (department_code),
  INDEX idx_user_permissions_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_data (
  id INT AUTO_INCREMENT PRIMARY KEY,
  department_code VARCHAR(50) NOT NULL,
  department_name VARCHAR(100) NOT NULL,
  product_code VARCHAR(80) NOT NULL,
  standard_name VARCHAR(255) NOT NULL,
  alias_name VARCHAR(255) NULL,
  brand VARCHAR(100) NOT NULL,
  spec VARCHAR(80) NOT NULL,
  package_count INT NOT NULL,
  activity_type VARCHAR(80) NULL,
  activity_rate DECIMAL(8,4) NULL,
  cost_price DECIMAL(10,2) NOT NULL,
  invoice_price DECIMAL(10,2) NOT NULL,
  sale_price DECIMAL(10,2) NOT NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  effective_start DATE NOT NULL,
  effective_end DATE NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_product_data_dept_product_period (department_code, product_code, effective_start),
  INDEX idx_product_data_department (department_code),
  INDEX idx_product_data_standard_name (standard_name),
  INDEX idx_product_data_alias_name (alias_name),
  INDEX idx_product_data_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);

await conn.query(`
INSERT INTO user_permissions
  (username, display_name, department_code, department_name, role, can_view_all_departments, status)
VALUES
  ('zhangsan', '张三', 'HD', '华东销售部', 'user', 0, 'active'),
  ('lisi', '李四', 'HN', '华南销售部', 'department_admin', 0, 'active'),
  ('wangwu', '王五', 'XB', '西北销售部', 'user', 0, 'active'),
  ('admin', '系统管理员', NULL, NULL, 'admin', 1, 'active')
ON DUPLICATE KEY UPDATE
  display_name = VALUES(display_name),
  department_code = VALUES(department_code),
  department_name = VALUES(department_name),
  role = VALUES(role),
  can_view_all_departments = VALUES(can_view_all_departments),
  status = VALUES(status);
`);

await conn.query(`
INSERT INTO product_data
  (department_code, department_name, product_code, standard_name, alias_name, brand, spec, package_count,
   activity_type, activity_rate, cost_price, invoice_price, sale_price, status, effective_start, effective_end)
VALUES
  ('HD', '华东销售部', 'YC-500-6-A42', '勇闯500ml*6瓶-有奖42%', '勇闯5006瓶-有奖42%', '勇闯', '500ml', 6, '有奖', 0.4200, 34.50, 48.00, 52.00, 'active', '2026-01-01', NULL),
  ('HN', '华南销售部', 'YC-500-6-A42', '勇闯500ml*6瓶-有奖42%', '勇闯5006瓶-有奖42%', '勇闯', '500ml', 6, '有奖', 0.4200, 35.20, 49.00, 53.00, 'active', '2026-01-01', NULL),
  ('XB', '西北销售部', 'YC-500-6-A42', '勇闯500ml*6瓶-有奖42%', '勇闯5006瓶-有奖42%', '勇闯', '500ml', 6, '有奖', 0.4200, 36.00, 50.00, 54.00, 'active', '2026-01-01', NULL),

  ('HD', '华东销售部', 'YZM-500-12-A40', '原汁麦500ml*12瓶-有奖40%', '原汁麦50012瓶-有奖40%', '原汁麦', '500ml', 12, '有奖', 0.4000, 51.00, 72.00, 78.00, 'active', '2026-01-01', NULL),
  ('HN', '华南销售部', 'YZM-500-12-A40', '原汁麦500ml*12瓶-有奖40%', '原汁麦50012瓶-有奖40%', '原汁麦', '500ml', 12, '有奖', 0.4000, 52.50, 73.50, 79.00, 'active', '2026-01-01', NULL),
  ('XB', '西北销售部', 'YZM-500-12-A40', '原汁麦500ml*12瓶-有奖40%', '原汁麦50012瓶-有奖40%', '原汁麦', '500ml', 12, '有奖', 0.4000, 54.00, 75.00, 81.00, 'active', '2026-01-01', NULL),

  ('HD', '华东销售部', 'YC-500-12-A25', '勇闯500ml*12瓶-有奖25%', '勇闯500*12瓶-有奖25%', '勇闯', '500ml', 12, '有奖', 0.2500, 62.00, 86.00, 92.00, 'active', '2026-01-01', NULL),
  ('HN', '华南销售部', 'YC-500-12-A25', '勇闯500ml*12瓶-有奖25%', '勇闯500*12瓶-有奖25%', '勇闯', '500ml', 12, '有奖', 0.2500, 64.00, 88.00, 94.00, 'active', '2026-01-01', NULL),
  ('XB', '西北销售部', 'YC-500-12-A25', '勇闯500ml*12瓶-有奖25%', '勇闯500*12瓶-有奖25%', '勇闯', '500ml', 12, '有奖', 0.2500, 65.50, 90.00, 96.00, 'active', '2026-01-01', NULL),

  ('HD', '华东销售部', 'CS-330-24-N', '纯生330ml*24瓶-普通装', '纯生33024瓶', '纯生', '330ml', 24, '普通', 0.0000, 66.00, 92.00, 99.00, 'active', '2026-01-01', NULL),
  ('HN', '华南销售部', 'CS-330-24-N', '纯生330ml*24瓶-普通装', '纯生33024瓶', '纯生', '330ml', 24, '普通', 0.0000, 67.50, 94.00, 101.00, 'active', '2026-01-01', NULL)
ON DUPLICATE KEY UPDATE
  department_name = VALUES(department_name),
  standard_name = VALUES(standard_name),
  alias_name = VALUES(alias_name),
  brand = VALUES(brand),
  spec = VALUES(spec),
  package_count = VALUES(package_count),
  activity_type = VALUES(activity_type),
  activity_rate = VALUES(activity_rate),
  cost_price = VALUES(cost_price),
  invoice_price = VALUES(invoice_price),
  sale_price = VALUES(sale_price),
  status = VALUES(status),
  effective_end = VALUES(effective_end);
`);

const [counts] = await conn.query(`
SELECT 'user_permissions' AS table_name, COUNT(*) AS count FROM user_permissions
UNION ALL
SELECT 'product_data' AS table_name, COUNT(*) AS count FROM product_data;
`);

const [permissionSample] = await conn.query(`
SELECT username, display_name, department_name, role, can_view_all_departments
FROM user_permissions
ORDER BY id;
`);

const [productSample] = await conn.query(`
SELECT department_name, product_code, standard_name, cost_price, invoice_price, sale_price
FROM product_data
WHERE product_code = 'YC-500-6-A42'
ORDER BY department_code;
`);

console.log(JSON.stringify({ counts, permissionSample, productSample }, null, 2));
await conn.end();
