const mysql = require('mysql2/promise');
const path = require('path');
const fs = require('fs');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'rsywf',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

async function query(sql, params) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

async function getRow(sql, params) {
  const rows = await query(sql, params);
  return rows.length ? rows[0] : null;
}

async function insert(table, data) {
  const keys = Object.keys(data);
  const cols = keys.join(', ');
  const placeholders = keys.map(() => '?').join(', ');
  const [result] = await pool.execute(`INSERT INTO \`${table}\` (${cols}) VALUES (${placeholders})`, Object.values(data));
  return result.insertId;
}

async function update(table, data, whereKey, whereVal) {
  const keys = Object.keys(data);
  const set = keys.map(k => `\`${k}\` = ?`).join(', ');
  const [result] = await pool.execute(`UPDATE \`${table}\` SET ${set} WHERE \`${whereKey}\` = ?`, [...Object.values(data), whereVal]);
  return result.affectedRows > 0;
}

async function remove(table, whereKey, whereVal) {
  const [result] = await pool.execute(`DELETE FROM \`${table}\` WHERE \`${whereKey}\` = ?`, [whereVal]);
  return result.affectedRows > 0;
}

async function initDB() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const statements = schema.split(';').filter(s => s.trim());
  for (const stmt of statements) {
    try { await pool.execute(stmt); } catch (e) { /* table may already exist */ }
  }
  console.log('Database tables initialized');
}

module.exports = { pool, query, getRow, insert, update, remove, initDB };
