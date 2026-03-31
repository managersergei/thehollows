// database/seed.js
// Заполнение базы данных из текущих JSON файлов.
// Конвертирует статичные данные в SQLite для быстрого доступа.

import { execute, query } from './sqlite-connector.js';
import { log } from '../utils/logger.js';

// ═══════════════════════════════════════════════════════════════
// CONFIG — загрузка из data/config.json
// ═══════════════════════════════════════════════════════════════
export function seedConfig(config) {
  log.info('seed', 'Заполнение таблицы config...');
  
  const categories = {
    // Мета
    tick_rate_ms: 'time',
    speed_multipliers: 'gameplay',
    auto_save_ticks: 'gameplay',
    
    // Старт
    start_units: 'gameplay',
    start_food: 'resources',
    start_water: 'resources',
    start_wood: 'resources',
    start_ore: 'resources',
    start_coal: 'resources',
    start_happiness: 'population',
    
    // Хранение
    storage_food: 'resources',
    storage_water: 'resources',
    storage_wood: 'resources',
    storage_ore: 'resources',
    storage_coal: 'resources',
    
    // Старение
    'aging.child_ticks': 'population',
    'aging.adult_ticks': 'population',
    'aging.veteran_ticks': 'population',
    veteran_multiplier: 'population',
    
    // Потребление
    food_per_unit_per_tick: 'resources',
    water_per_unit_per_tick: 'resources',
    
    // Добыча
    gathering_base_rate: 'resources',
    gathering_veteran_multiplier: 'resources',
    gathering_transition_ticks: 'resources',
    
    // Счастье
    happiness_min: 'population',
    happiness_max: 'population',
    happiness_penalty_threshold: 'population',
    happiness_production_penalty: 'population',
    happiness_birth_chance_penalty: 'population',
    
    // Рождаемость
    population_base_birth_chance: 'population',
    population_ticks_together_multiplier: 'population',
    population_max_birth_chance: 'population',
    
    // Волны
    waves_first_wave_min_ticks: 'gameplay',
    waves_first_wave_max_ticks: 'gameplay',
    waves_interval_min_ticks: 'gameplay',
    waves_interval_max_ticks: 'gameplay',
    waves_scaling_factor: 'gameplay',
    
    // Лидер
    leader_hp: 'gameplay',
    leader_base_encounter_chance: 'gameplay',
    leader_travel_ticks_per_location: 'gameplay',
  };

  // Обычные числовые значения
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

  for (const key of numericKeys) {
    const value = getNestedValue(config, key);
    if (value !== undefined) {
      const category = categories[key] || 'gameplay';
      execute(
        'INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
        [key, value, null, category]
      );
    }
  }

  // Стартовые значения
  if (config.start) {
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['start_units', config.start.units, null, 'gameplay']);
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['start_food', config.start.food, null, 'resources']);
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['start_water', config.start.water, null, 'resources']);
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['start_wood', config.start.wood, null, 'resources']);
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['start_ore', config.start.ore, null, 'resources']);
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['start_coal', config.start.coal, null, 'resources']);
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['start_happiness', config.start.happiness, null, 'population']);
  }

  // Лимиты хранилищ
  if (config.storage_defaults) {
    for (const [resource, amount] of Object.entries(config.storage_defaults)) {
      execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
        [`storage_${resource}`, amount, null, 'resources']);
    }
  }

  // Массивы как JSON
  if (config.speed_multipliers) {
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['speed_multipliers', null, JSON.stringify(config.speed_multipliers), 'gameplay']);
  }

  // Булевы значения (храним как INTEGER)
  if (config.dev_mode !== undefined) {
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['dev_mode', config.dev_mode ? 1 : 0, null, 'gameplay']);
  }
  if (config.log_level) {
    execute('INSERT OR REPLACE INTO config (key, value, value_text, category) VALUES (?, ?, ?, ?)',
      ['log_level', null, config.log_level, 'gameplay']);
  }

  log.info('seed', `Таблица config заполнена (${numericKeys.length + 12} записей)`);
}

// ═══════════════════════════════════════════════════════════════
// UNIT_CLASSES — загрузка из data/units-data.json
// ═══════════════════════════════════════════════════════════════
export function seedUnitClasses(unitsData) {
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

  for (const [classId, classData] of Object.entries(unitsData.classes)) {
    execute(
      'INSERT OR REPLACE INTO unit_classes (id, max_hp, gathering_rate, description) VALUES (?, ?, ?, ?)',
      [classId, classData.hp, classData.gatheringRate, descriptions[classId] || '']
    );
  }

  log.info('seed', `Таблица unit_classes заполнена (${Object.keys(unitsData.classes).length} записей)`);
}

// ═══════════════════════════════════════════════════════════════
// RESOURCE_SPOTS — загрузка из data/resource-spots.json
// ═══════════════════════════════════════════════════════════════
export function seedResourceSpots(resourceSpots) {
  log.info('seed', 'Заполнение таблицы resource_spots...');
  
  if (!resourceSpots || !resourceSpots.spots) {
    log.warn('seed', 'resource-spots.json не содержит spots');
    return;
  }

  for (const spot of resourceSpots.spots) {
    execute(
      `INSERT OR REPLACE INTO resource_spots 
       (id, type, name, total_amount, base_rate, requires_tech) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [spot.id, spot.type, spot.name, spot.totalAmount, spot.baseRate, spot.requiresTech || null]
    );
  }

  log.info('seed', `Таблица resource_spots заполнена (${resourceSpots.spots.length} записей)`);
}

// ═══════════════════════════════════════════════════════════════
// GAME_EVENTS — загрузка из events/events.json
// ═══════════════════════════════════════════════════════════════
export function seedGameEvents(events) {
  log.info('seed', 'Заполнение таблицы game_events...');
  
  if (!Array.isArray(events)) {
    log.warn('seed', 'events.json не является массивом');
    return;
  }

  for (const event of events) {
    // condition_key — для resource_gte это resource, для остальных NULL
    let conditionKey = null;
    if (event.condition && event.condition.type === 'resource_gte') {
      conditionKey = event.condition.resource;
    }

    execute(
      `INSERT OR REPLACE INTO game_events 
       (id, description, active, once, condition_type, condition_key, condition_value, action_type, action_params) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        event.id,
        event.description || '',
        event.active ? 1 : 0,
        event.once ? 1 : 0,
        event.condition?.type || null,
        conditionKey,
        event.condition?.value || null,
        event.action?.type || null,
        event.action ? JSON.stringify(event.action) : null
      ]
    );
  }

  log.info('seed', `Таблица game_events заполнена (${events.length} записей)`);
}

// ═══════════════════════════════════════════════════════════════
// Главная функция — заполнить все таблицы
// ═══════════════════════════════════════════════════════════════
export function seedDatabase(jsonData) {
  log.info('seed', 'Начало заполнения базы данных...');
  
  seedConfig(jsonData.config);
  seedUnitClasses(jsonData.unitsData);
  seedResourceSpots(jsonData.resourceSpots);
  seedGameEvents(jsonData.events);
  
  log.info('seed', 'База данных успешно заполнена');
}

// Вспомогательная функция для получения вложенных значений
// Поддерживает: ключи верхнего уровня (tick_rate_ms) и вложенные пути (aging.child_ticks)
function getNestedValue(obj, path) {
  // Если содержит '.' — вложенный путь (например, aging.child_ticks)
  if (path.includes('.')) {
    return path.split('.').reduce((current, key) => current && current[key], obj);
  }
  // Иначе — ключ верхнего уровня (например, tick_rate_ms)
  return obj[path];
}
