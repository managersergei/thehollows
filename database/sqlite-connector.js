import { log } from '../utils/logger.js';

let db = null;
let SQL = null;

// Загрузить sql.js через fetch + Function (обход ESM/CJS проблемы)
async function loadSqlJs() {
  const response = await fetch('./lib/sql.js/sql-wasm.js');
  const code = await response.text();
  const f = new Function('exports', code);
  const exports = {};
  f(exports);
  return exports.Module({
    locateFile: file => `./lib/sql.js/${file}`
  });
}

// Инициализировать базу данных (вызывается из main.js)
export async function initDatabase(schemaSql) {
  if (db) {
    log.warn('database', 'База данных уже инициализирована');
    return db;
  }

  log.info('database', 'Инициализация SQLite...');

  // Загрузить sql.js через fetch (хак для ESM)
  SQL = await loadSqlJs();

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
