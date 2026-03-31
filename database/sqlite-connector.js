// database/sqlite-connector.js
// Подключение к SQLite через sql.js (in-memory база данных).
// Инициализируется один раз при старте игры.

import initSqlJs from 'https://cdn.jsdelivr.net/npm/sql.js@1.10.2/dist/sql-wasm.js';
import { log } from '../utils/logger.js';

let db = null;
let SQL = null;

// Инициализировать базу данных (вызывается из main.js)
export async function initDatabase(schemaSql) {
  if (db) {
    log.warn('database', 'База данных уже инициализирована');
    return db;
  }

  log.info('database', 'Инициализация SQLite...');

  // Инициализировать sql.js
  SQL = await initSqlJs({
    locateFile: file => `https://cdn.jsdelivr.net/npm/sql.js@1.10.2/dist/${file}`
  });

  // Создать in-memory базу данных
  db = new SQL.Database();
  log.info('database', 'SQLite in-memory база данных создана');

  // Применить схему
  if (schemaSql) {
    db.run(schemaSql);
    log.info('database', 'Схема базы данных применена');
  }

  return db;
}

// Получить экземпляр базы данных
export function getDatabase() {
  if (!db) {
    throw new Error('База данных не инициализирована. Вызовите initDatabase() сначала.');
  }
  return db;
}

// Выполнить запрос с параметрами
export function query(sql, params = []) {
  const stmt = getDatabase().prepare(sql);
  stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

// Выполнить запрос без возврата результатов (INSERT, UPDATE, DELETE)
export function execute(sql, params = []) {
  getDatabase().run(sql, params);
}

// Закрыть базу данных (при закрытии игры)
export function closeDatabase() {
  if (db) {
    db.close();
    db = null;
    log.info('database', 'База данных закрыта');
  }
}

// Экспорт для отладки
export function exportDatabase() {
  if (!db) return null;
  const data = db.export();
  const buffer = new Uint8Array(data);
  return buffer;
}

// Импорт из буфера (для загрузки сохранения)
export function importDatabase(buffer) {
  if (db) {
    db.close();
  }
  db = new SQL.Database(buffer);
  log.info('database', 'База данных импортирована из буфера');
  return db;
}
