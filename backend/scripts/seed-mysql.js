import mysql from 'mysql2/promise';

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
CREATE TABLE IF NOT EXISTS departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  role ENUM('user','department_admin','admin') NOT NULL DEFAULT 'user',
  department_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_department FOREIGN KEY (department_id) REFERENCES departments(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  standard_name VARCHAR(255) NOT NULL,
  brand VARCHAR(100) NOT NULL,
  spec VARCHAR(80) NOT NULL,
  package_count INT NOT NULL,
  activity_type VARCHAR(80) NULL,
  activity_rate DECIMAL(8,4) NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_product_identity (brand, spec, package_count, activity_type, activity_rate)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS product_aliases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  alias_name VARCHAR(255) NOT NULL,
  normalized_alias VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_alias (normalized_alias),
  CONSTRAINT fk_alias_product FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS department_products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  department_id INT NOT NULL,
  product_id INT NOT NULL,
  cost_price DECIMAL(10,2) NOT NULL,
  invoice_price DECIMAL(10,2) NOT NULL,
  sale_price DECIMAL(10,2) NOT NULL,
  effective_start DATE NOT NULL,
  effective_end DATE NULL,
  status ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_department_product_period (department_id, product_id, effective_start),
  CONSTRAINT fk_dp_department FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_dp_product FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`);

await conn.query(`
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE department_products;
TRUNCATE TABLE product_aliases;
TRUNCATE TABLE users;
TRUNCATE TABLE products;
TRUNCATE TABLE departments;
SET FOREIGN_KEY_CHECKS = 1;
`);

await conn.query(`
INSERT INTO departments (code, name) VALUES
  ('HD', '华东销售部'),
  ('HN', '华南销售部'),
  ('XB', '西北销售部');

INSERT INTO users (username, password_hash, display_name, role, department_id)
SELECT 'zhangsan', '$2b$10$demo', '张三', 'user', id FROM departments WHERE code = 'HD';
INSERT INTO users (username, password_hash, display_name, role, department_id)
SELECT 'lisi', '$2b$10$demo', '李四', 'department_admin', id FROM departments WHERE code = 'HN';
INSERT INTO users (username, password_hash, display_name, role, department_id)
VALUES ('admin', '$2b$10$demo', '系统管理员', 'admin', NULL);

INSERT INTO products (standard_name, brand, spec, package_count, activity_type, activity_rate, status) VALUES
  ('勇闯500ml*6瓶-有奖42%', '勇闯', '500ml', 6, '有奖', 0.4200, 'active'),
  ('原汁麦500ml*12瓶-有奖40%', '原汁麦', '500ml', 12, '有奖', 0.4000, 'active'),
  ('勇闯500ml*12瓶-有奖25%', '勇闯', '500ml', 12, '有奖', 0.2500, 'active'),
  ('纯生330ml*24瓶-普通装', '纯生', '330ml', 24, '普通', 0.0000, 'active');

INSERT INTO product_aliases (product_id, alias_name, normalized_alias)
SELECT id, '勇闯5006瓶-有奖42%', '勇闯5006瓶有奖42%' FROM products WHERE standard_name = '勇闯500ml*6瓶-有奖42%';
INSERT INTO product_aliases (product_id, alias_name, normalized_alias)
SELECT id, '原汁麦50012瓶-有奖40%', '原汁麦50012瓶有奖40%' FROM products WHERE standard_name = '原汁麦500ml*12瓶-有奖40%';
INSERT INTO product_aliases (product_id, alias_name, normalized_alias)
SELECT id, '勇闯500*12瓶-有奖25%', '勇闯50012瓶有奖25%' FROM products WHERE standard_name = '勇闯500ml*12瓶-有奖25%';
`);

await conn.query(`
INSERT INTO department_products (department_id, product_id, cost_price, invoice_price, sale_price, effective_start, effective_end, status)
SELECT d.id, p.id,
  CASE d.code WHEN 'HD' THEN 34.50 WHEN 'HN' THEN 35.20 ELSE 36.00 END,
  CASE d.code WHEN 'HD' THEN 48.00 WHEN 'HN' THEN 49.00 ELSE 50.00 END,
  CASE d.code WHEN 'HD' THEN 52.00 WHEN 'HN' THEN 53.00 ELSE 54.00 END,
  '2026-01-01', NULL, 'active'
FROM departments d JOIN products p ON p.standard_name = '勇闯500ml*6瓶-有奖42%';

INSERT INTO department_products (department_id, product_id, cost_price, invoice_price, sale_price, effective_start, effective_end, status)
SELECT d.id, p.id,
  CASE d.code WHEN 'HD' THEN 51.00 WHEN 'HN' THEN 52.50 ELSE 54.00 END,
  CASE d.code WHEN 'HD' THEN 72.00 WHEN 'HN' THEN 73.50 ELSE 75.00 END,
  CASE d.code WHEN 'HD' THEN 78.00 WHEN 'HN' THEN 79.00 ELSE 81.00 END,
  '2026-01-01', NULL, 'active'
FROM departments d JOIN products p ON p.standard_name = '原汁麦500ml*12瓶-有奖40%';

INSERT INTO department_products (department_id, product_id, cost_price, invoice_price, sale_price, effective_start, effective_end, status)
SELECT d.id, p.id,
  CASE d.code WHEN 'HD' THEN 62.00 WHEN 'HN' THEN 64.00 ELSE 65.50 END,
  CASE d.code WHEN 'HD' THEN 86.00 WHEN 'HN' THEN 88.00 ELSE 90.00 END,
  CASE d.code WHEN 'HD' THEN 92.00 WHEN 'HN' THEN 94.00 ELSE 96.00 END,
  '2026-01-01', NULL, 'active'
FROM departments d JOIN products p ON p.standard_name = '勇闯500ml*12瓶-有奖25%';
`);

const [counts] = await conn.query(`
SELECT 'departments' AS table_name, COUNT(*) AS count FROM departments
UNION ALL SELECT 'users', COUNT(*) FROM users
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'product_aliases', COUNT(*) FROM product_aliases
UNION ALL SELECT 'department_products', COUNT(*) FROM department_products;
`);

const [sample] = await conn.query(`
SELECT d.name AS department, p.standard_name, dp.cost_price, dp.invoice_price, dp.sale_price
FROM department_products dp
JOIN departments d ON d.id = dp.department_id
JOIN products p ON p.id = dp.product_id
WHERE p.standard_name = '勇闯500ml*6瓶-有奖42%'
ORDER BY d.code;
`);

console.log(JSON.stringify({ counts, sample }, null, 2));
await conn.end();
