// database/seed.js
// Заполнение базы данных из данных в памяти (config-data.js, buildings-data.js) в IndexedDB.

import { getDatabase } from './db-connector.js';
import { log } from '../utils/logger.js';
import buildingEffectsData from '../data/building-effects.json';
import { configData } from '../data/config-data.js';
import { buildingsData } from '../data/buildings-data.js';

/**
 * Заполнить все таблицы базы данных
 * @param {Object} jsonData - Данные из JSON файлов (units, events, resources)
 */
export async function seedDatabase(jsonData) {
  log.info('seed', 'Начало заполнения базы данных...');
  
  const db = getDatabase();
  
  // Старые таблицы в одной транзакции
  const oldTx = db.transaction(['config', 'unitClasses', 'resourceSpots', 'gameEvents'], 'readwrite');
  await seedConfig(oldTx);
  await seedUnitClasses(oldTx, jsonData.unitsData);
  await seedResourceSpots(oldTx, jsonData.resourceSpots);
  await seedGameEvents(oldTx, jsonData.events);
  await oldTx.done;
  
  // Новые таблицы для зданий в отдельной транзакции
  await setBuildingsCatalog();
  
  log.info('seed', 'База данных успешно заполнена');
}

// ═══════════════════════════════════════════════════════════════════
// CONFIG — загрузка из config-data.js (единый источник)
// ═══════════════════════════════════════════════════════════════════
async function seedConfig(tx) {
  log.info('seed', 'Заполнение таблицы config...');
  
  const config = configData;
  
  if (!config) {
    log.warn('seed', 'config не найден');
    return;
  }

  const categories = {
    tick_rate_ms: 'time',
    speed_multipliers: 'gameplay',
    auto_save_ticks: 'gameplay',
    start_units: 'gameplay',
    start_food: 'resources',
    start_water: 'resources',
    start_wood: 'resources',
    start_ore: 'resources',
    start_coal: 'resources',
    start_happiness: 'population',
    storage_food: 'resources',
    storage_water: 'resources',
    storage_wood: 'resources',
    storage_ore: 'resources',
    storage_coal: 'resources',
    'aging.child_ticks': 'population',
    'aging.adult_ticks': 'population',
    'aging.veteran_ticks': 'population',
    veteran_multiplier: 'population',
    food_per_unit_per_tick: 'resources',
    water_per_unit_per_tick: 'resources',
    gathering_base_rate: 'resources',
    gathering_veteran_multiplier: 'resources',
    gathering_transition_ticks: 'resources',
    happiness_min: 'population',
    happiness_max: 'population',
    happiness_penalty_threshold: 'population',
    happiness_production_penalty: 'population',
    happiness_birth_chance_penalty: 'population',
    population_base_birth_chance: 'population',
    population_ticks_together_multiplier: 'population',
    population_max_birth_chance: 'population',
    waves_first_wave_min_ticks: 'gameplay',
    waves_first_wave_max_ticks: 'gameplay',
    waves_interval_min_ticks: 'gameplay',
    waves_interval_max_ticks: 'gameplay',
    waves_scaling_factor: 'gameplay',
    leader_hp: 'gameplay',
    leader_base_encounter_chance: 'gameplay',
    leader_travel_ticks_per_location: 'gameplay',
  };

  const numericKeys = [
    'tick_rate_ms', 'auto_save_ticks',
    'veteran_multiplier', 'food_per_unit_per_tick', 'water_per_unit_per_tick',
    'gathering_base_rate', 'gathering_veteran_multiplier', 'gathering_transition_ticks',
    'happiness_min', 'happiness_max', 'happiness_penalty_threshold',
    'happiness_production_penalty', 'happiness_birth_chance_penalty',
    'population_base_birth_chance', 'population_ticks_together_multiplier', 'population_max_birth_chance',
    'waves_first_wave_min_ticks', 'waves_first_wave_max_ticks',
    'waves_interval_min_ticks', 'waves_interval_max_ticks', 'waves_scaling_factor',
    'leader_hp', 'leader_base_encounter_chance', 'leader_travel_ticks_per_location',
    'aging.child_ticks', 'aging.adult_ticks', 'aging.veteran_ticks',
  ];

  const store = tx.objectStore('config');
  
  // Числовые значения
  for (const key of numericKeys) {
    const value = getNestedValue(config, key);
    if (value !== undefined) {
      await store.put({
        key,
        value,
        valueText: null,
        category: categories[key] || 'gameplay'
      });
    }
  }

  // Стартовые значения
  if (config.start) {
    await store.put({ key: 'start_units', value: config.start.units, category: 'gameplay' });
    await store.put({ key: 'start_food', value: config.start.food, category: 'resources' });
    await store.put({ key: 'start_water', value: config.start.water, category: 'resources' });
    await store.put({ key: 'start_wood', value: config.start.wood, category: 'resources' });
    await store.put({ key: 'start_ore', value: config.start.ore, category: 'resources' });
    await store.put({ key: 'start_coal', value: config.start.coal, category: 'resources' });
    await store.put({ key: 'start_happiness', value: config.start.happiness, category: 'population' });
  }

  // Лимиты хранилищ
  if (config.storage_defaults) {
    for (const [resource, amount] of Object.entries(config.storage_defaults)) {
      await store.put({ key: `storage_${resource}`, value: amount, category: 'resources' });
    }
  }

  // Массивы как JSON
  if (config.speed_multipliers) {
    await store.put({ key: 'speed_multipliers', value: null, valueText: JSON.stringify(config.speed_multipliers), category: 'gameplay' });
  }

  // Wandering — JSON объект
  if (config.wandering) {
    await store.put({ key: 'wandering', value: null, valueText: JSON.stringify(config.wandering), category: 'gameplay' });
    log.info('seed', 'Добавлен wandering в config');
  }

  // Булевы значения
  if (config.dev_mode !== undefined) {
    await store.put({ key: 'dev_mode', value: config.dev_mode ? 1 : 0, category: 'gameplay' });
  }
  if (config.log_level) {
    await store.put({ key: 'log_level', value: null, valueText: config.log_level, category: 'gameplay' });
  }

  log.info('seed', `Таблица config заполнена`);
}

// ═══════════════════════════════════════════════════════════════════
// UNIT_CLASSES — загрузка из data/units-data.json
// ═══════════════════════════════════════════════════════════════════
async function seedUnitClasses(tx, unitsData) {
  log.info('seed', 'Заполнение таблицы unit_classes...');
  
  if (!unitsData || !unitsData.classes) {
    log.warn('seed', 'units-data.json не содержит classes');
    return;
  }

  const descriptions = {
    worker: 'Рабочий — базовый класс для сбора ресурсов',
    soldier: 'Солдат — защитник поселения',
    engineer: 'Инженер — специалист по строительству',
    hunter: 'Охотник — быстрый сбор еды',
    farmer: 'Фермер — стабильное производство пищи'
  };

  const store = tx.objectStore('unitClasses');
  
  for (const [classId, classData] of Object.entries(unitsData.classes)) {
    await store.put({
      id: classId,
      maxHp: classData.hp,
      gatheringRate: classData.gatheringRate,
      description: descriptions[classId] || ''
    });
  }

  log.info('seed', `Таблица unit_classes заполнена (${Object.keys(unitsData.classes).length} записей)`);
}

// ═══════════════════════════════════════════════════════════════════
// RESOURCE_SPOTS — загрузка из data/resource-spots.json
// ═══════════════════════════════════════════════════════════════════
async function seedResourceSpots(tx, resourceSpots) {
  log.info('seed', 'Заполнение таблицы resource_spots...');
  
  if (!resourceSpots || !resourceSpots.spots) {
    log.warn('seed', 'resource-spots.json не содержит spots');
    return;
  }

  const store = tx.objectStore('resourceSpots');
  
  for (const spot of resourceSpots.spots) {
    await store.put({
      id: spot.id,
      type: spot.type,
      name: spot.name,
      totalAmount: spot.totalAmount,
      baseRate: spot.baseRate,
      requiresTech: spot.requiresTech || null
    });
  }

  log.info('seed', `Таблица resource_spots заполнена (${resourceSpots.spots.length} записей)`);
}

// ═══════════════════════════════════════════════════════════════════
// GAME_EVENTS — загрузка из events/events.json
// ═══════════════════════════════════════════════════════════════════
async function seedGameEvents(tx, events) {
  log.info('seed', 'Заполнение таблицы game_events...');
  
  if (!Array.isArray(events)) {
    log.warn('seed', 'events.json не является массивом');
    return;
  }

  const store = tx.objectStore('gameEvents');
  
  for (const event of events) {
    let conditionKey = null;
    if (event.condition && event.condition.type === 'resource_gte') {
      conditionKey = event.condition.resource;
    }

    await store.put({
      id: event.id,
      description: event.description || '',
      active: event.active ? 1 : 0,
      once: event.once ? 1 : 0,
      conditionType: event.condition?.type || null,
      conditionKey: conditionKey,
      conditionValue: event.condition?.value || null,
      actionType: event.action?.type || null,
      actionParams: event.action ? JSON.stringify(event.action) : null
    });
  }

  log.info('seed', `Таблица game_events заполнена (${events.length} записей)`);
}

// Вспомогательная функция для получения вложенных значений
function getNestedValue(obj, path) {
  if (path.includes('.')) {
    return path.split('.').reduce((current, key) => current && current[key], obj);
  }
  return obj[path];
}

// ═══════════════════════════════════════════════════════════════════
// BUILDINGS_CATALOG — загрузка каталога зданий
// ═══════════════════════════════════════════════════════════════════

/**
 * Заполняет справочник зданий в БД
 * Использует buildings-data.js как единый источник
 */
export async function setBuildingsCatalog() {
  const db = getDatabase();
  
  try {
    const tx = db.transaction('buildings_catalog', 'readwrite');
    const store = tx.objectStore('buildings_catalog');
    
    for (const building of buildingsData) {
      await store.put(building);
    }
    
    await tx.done;
    log.info('seed', `Таблица buildings_catalog заполнена (${buildingsData.length} записей)`);
  } catch (err) {
    log.warn('seed', `Ошибка заполнения buildings_catalog: ${err.message}`);
  }
}
