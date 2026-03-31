import { log } from '../utils/logger.js';

let db = null;
let SQL = null;

/**
 * Инициализировать базу данных (вызывается из main.js)
 * @param {string} [schemaSql] - SQL для создания схемы
 * @returns {Promise<any>} Экземпляр базы данных
 */
export async function initDatabase(schemaSql) {
  if (db) {
    log.warn('database', 'База данных уже инициализирована');
    return db;
  }

  log.info('database', 'Инициализация SQLite...');

  try {
    // Загрузить sql.js через динамический импорт (ESM)
    const initSqlJs = (await import('./lib/sql.js/sql-wasm.js')).default;
    
    // Инициализировать sql.js с указанием расположения WASM файла
    SQL = await initSqlJs({
      locateFile: file => `./lib/sql.js/${file}`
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
  } catch (err) {
    log.error('database', `Ошибка инициализации SQLite: ${err.message}`);
    throw err;
  }
}

/**
 * Получить экземпляр базы данных
 * @returns {any} Экземпляр БД
 * @throws {Error} Если БД не инициализирована
 */
export function getDatabase() {
  if (!db) {
    throw new Error('База данных не инициализирована. Вызовите initDatabase() сначала.');
  }
  return db;
}

/**
 * Выполнить запрос с параметрами (SELECT)
 * @param {string} sql - SQL запрос
 * @param {any[]} [params] - Параметры запроса
 * @returns {any[]} Массив результатов
 */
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

/**
 * Выполнить запрос без возврата результатов (INSERT, UPDATE, DELETE)
 * @param {string} sql - SQL запрос
 * @param {any[]} [params] - Параметры запроса
 */
export function execute(sql, params = []) {
  getDatabase().run(sql, params);
}

/**
 * Закрыть базу данных (при закрытии игры)
 */
export function closeDatabase() {
  if (db) {
    db.close();
    db = null;
    log.info('database', 'База данных закрыта');
  }
}

/**
 * Экспорт базы данных в буфер (для сохранения)
 * @returns {Uint8Array|null} Бинарный буфер БД
 */
export function exportDatabase() {
  if (!db) return null;
  const data = db.export();
  return new Uint8Array(data);
}

/**
 * Импорт базы данных из буфера (для загрузки сохранения)
 * @param {Uint8Array} buffer - Бинарный буфер БД
 * @returns {any} Экземпляр БД
 */
export function importDatabase(buffer) {
  if (db) {
    db.close();
  }
  db = new SQL.Database(buffer);
  log.info('database', 'База данных импортирована из буфера');
  return db;
}
