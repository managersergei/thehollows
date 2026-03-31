// database/db-connector.js
// IndexedDB через idb — чистый браузерный API без WASM

import { openDB } from 'idb';
import { log } from '../utils/logger.js';

const DB_NAME = 'the-hollows';
const DB_VERSION = 1;

let db = null;

/**
 * Инициализировать базу данных (вызывается из main.js)
 * @returns {Promise<any>} Экземпляр БД
 */
export async function initDatabase() {
  if (db) {
    log.warn('database', 'База данных уже инициализирована');
    return db;
  }

  log.info('database', 'Инициализация IndexedDB...');

  try {
    db = await openDB(DB_NAME, DB_VERSION, {
      upgrade(database) {
        // Config — key-value хранилище
        if (!database.objectStoreNames.contains('config')) {
          database.createObjectStore('config', { keyPath: 'key' });
        }

        // Unit classes — характеристики юнитов
        if (!database.objectStoreNames.contains('unitClasses')) {
          database.createObjectStore('unitClasses', { keyPath: 'id' });
        }

        // Resource spots — точки ресурсов
        if (!database.objectStoreNames.contains('resourceSpots')) {
          const store = database.createObjectStore('resourceSpots', { keyPath: 'id' });
          store.createIndex('type', 'type');
        }

        // Game events — нарративные скрипты
        if (!database.objectStoreNames.contains('gameEvents')) {
          const store = database.createObjectStore('gameEvents', { keyPath: 'id' });
          store.createIndex('active', 'active');
        }

        // Buildings — справочник зданий
        if (!database.objectStoreNames.contains('buildings')) {
          database.createObjectStore('buildings', { keyPath: 'id' });
        }

        // Technologies — дерево технологий
        if (!database.objectStoreNames.contains('technologies')) {
          const store = database.createObjectStore('technologies', { keyPath: 'id' });
          store.createIndex('tier', 'tier');
        }

        // Happiness triggers — триггеры счастья
        if (!database.objectStoreNames.contains('happinessTriggers')) {
          database.createObjectStore('happinessTriggers', { keyPath: 'id' });
        }

        // Enemy templates — шаблоны противников
        if (!database.objectStoreNames.contains('enemyTemplates')) {
          const store = database.createObjectStore('enemyTemplates', { keyPath: 'id' });
          store.createIndex('hp', 'hp');
        }
      }
    });

    log.info('database', 'IndexedDB инициализирована');
    return db;
  } catch (err) {
    log.error('database', `Ошибка инициализации IndexedDB: ${err.message}`);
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
 * Закрыть базу данных
 */
export function closeDatabase() {
  if (db) {
    db.close();
    db = null;
    log.info('database', 'База данных закрыта');
  }
}

/**
 * Удалить все данные (для сброса)
 */
export async function clearDatabase() {
  const database = getDatabase();
  const stores = ['config', 'unitClasses', 'resourceSpots', 'gameEvents', 
                  'buildings', 'technologies', 'happinessTriggers', 'enemyTemplates'];
  
  const tx = database.transaction(stores, 'readwrite');
  await Promise.all([
    ...stores.map(store => tx.objectStore(store).clear()),
    tx.done
  ]);
  
  log.info('database', 'База данных очищена');
}
