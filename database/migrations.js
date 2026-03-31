// database/migrations.js
// Миграции базы данных — проверка и обновление схемы.
// Вызывается при старте игры.

import { getDatabase, execute } from './sqlite-connector.js';
import { log } from '../utils/logger.js';

// Текущая версия схемы
const CURRENT_VERSION = 1;

// Проверить что все таблицы существуют
export function validateSchema() {
  const db = getDatabase();
  const requiredTables = [
    'config',
    'unit_classes',
    'resource_spots',
    'game_events',
    'buildings',
    'technologies',
    'happiness_triggers',
    'enemy_templates'
  ];

  for (const tableName of requiredTables) {
    const result = db.exec(`
      SELECT name FROM sqlite_master 
      WHERE type='table' AND name='${tableName}'
    `);
    
    if (result.length === 0 || result[0].values.length === 0) {
      throw new Error(`Таблица '${tableName}' не найдена в базе данных`);
    }
  }

  log.info('migrations', `Схема базы данных валидна (v${CURRENT_VERSION})`);
  return true;
}

// Получить количество записей в таблице
export function getTableCount(tableName) {
  const db = getDatabase();
  const result = db.exec(`SELECT COUNT(*) as count FROM ${tableName}`);
  if (result.length === 0) return 0;
  return result[0].values[0][0];
}

// Проверить что таблица заполнена данными
export function validateData() {
  const checks = [
    { table: 'config',           minCount: 10,  name: 'Конфигурация' },
    { table: 'unit_classes',    minCount: 5,   name: 'Классы юнитов' },
    { table: 'resource_spots',  minCount: 1,   name: 'Точки ресурсов' },
    { table: 'game_events',     minCount: 1,   name: 'Игровые события' },
  ];

  for (const check of checks) {
    const count = getTableCount(check.table);
    if (count < check.minCount) {
      log.warn('migrations', `Таблица '${check.table}' содержит только ${count} записей (ожидается минимум ${check.minCount})`);
    }
  }

  log.info('migrations', 'Проверка данных завершена');
}

// Запустить все миграции
export async function runMigrations() {
  log.info('migrations', 'Запуск проверки миграций...');
  
  try {
    validateSchema();
    validateData();
    log.info('migrations', 'Миграции успешно проверены');
    return true;
  } catch (err) {
    log.error('migrations', `Ошибка миграций: ${err.message}`);
    throw err;
  }
}
