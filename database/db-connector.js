// database/db-connector.js
// IndexedDB через idb — чистый браузерный API без WASM

import { openDB } from 'idb';
import { log } from '../utils/logger.js';

const DB_NAME = 'the-hollows';
const DB_VERSION = 2;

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
      upgrade(database, oldVersion) {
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

        // === BUILDING SYSTEM (v2) ===
        
        // Buildings catalog — справочник зданий
        if (!database.objectStoreNames.contains('buildings_catalog')) {
          const store = database.createObjectStore('buildings_catalog', { keyPath: 'id' });
          store.createIndex('category', 'category');
          store.createIndex('unlockResearch', 'unlockResearch');
        }

        // Building spots — места для постройки
        if (!database.objectStoreNames.contains('building_spots')) {
          const store = database.createObjectStore('building_spots', { keyPath: 'id' });
          store.createIndex('type', 'type');
          store.createIndex('buildingId', 'buildingId');
        }

        // Building upgrades — улучшения зданий
        if (!database.objectStoreNames.contains('building_upgrades')) {
          const store = database.createObjectStore('building_upgrades', { keyPath: 'id' });
          store.createIndex('buildingId', 'buildingId');
          store.createIndex('tier', 'tier');
        }

        // Building upgrade requirements — требования для улучшений
        if (!database.objectStoreNames.contains('building_upgrade_requirements')) {
          database.createObjectStore('building_upgrade_requirements', { keyPath: 'id' });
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
  
  // Старые таблицы (v1)
  const oldStores = ['config', 'unitClasses', 'resourceSpots', 'gameEvents', 
                     'buildings', 'technologies', 'happinessTriggers', 'enemyTemplates'];
  
  // Новые таблицы (v2)
  const newStores = ['buildings_catalog', 'building_spots', 'building_upgrades', 
                     'building_upgrade_requirements'];
  
  const allStores = [...oldStores, ...newStores];
  
  // Разбиваем транзакции: старые таблицы отдельно от новых
  try {
    // Очищаем старые таблицы
    const oldTx = database.transaction(oldStores, 'readwrite');
    await Promise.all([
      ...oldStores.map(store => {
        try {
          return oldTx.objectStore(store).clear();
        } catch {
          return Promise.resolve(); // Таблица может не существовать
        }
      }),
      oldTx.done
    ]);
  } catch (err) {
    log.warn('database', `Ошибка очистки старых таблиц: ${err.message}`);
  }
  
  try {
    // Очищаем новые таблицы
    const newTx = database.transaction(newStores, 'readwrite');
    await Promise.all([
      ...newStores.map(store => {
        try {
          return newTx.objectStore(store).clear();
        } catch {
          return Promise.resolve(); // Таблица может не существовать
        }
      }),
      newTx.done
    ]);
  } catch (err) {
    log.warn('database', `Ошибка очистки новых таблиц: ${err.message}`);
  }
  
  log.info('database', 'База данных очищена');
}
