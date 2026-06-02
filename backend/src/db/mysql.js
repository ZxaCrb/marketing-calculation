import mysql from 'mysql2/promise';
import { config } from '../config.js';

export async function getConnection() {
  const connection = await mysql.createConnection({
    ...config.mysql,
    charset: 'utf8mb4'
  });
  await connection.query('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci');
  return connection;
}
