// core/validator.js
// Проверяет конфиги при старте игры.
// Если что-то не так — останавливает запуск с внятной ошибкой.
// Лучше узнать о проблеме здесь, чем ловить NaN в системах.

import { log } from '../utils/logger.js';

// Проверяет что поле существует и имеет нужный тип
function assertField(obj, path, expectedType, context) {
  const keys  = path.split('.');
  let   value = obj;

  for (const key of keys) {
    if (value === null || value === undefined || !(key in value)) {
      throw new Error(`[validator] ${context}: отсутствует поле "${path}"`);
    }
    value = value[key];
  }

  if (expectedType && typeof value !== expectedType) {
    throw new Error(
      `[validator] ${context}: поле "${path}" должно быть ${expectedType}, получено ${typeof value}`
    );
  }

  return value;
}

function assertPositive(obj, path, context) {
  const value = assertField(obj, path, 'number', context);
  if (value <= 0) {
    throw new Error(`[validator] ${context}: "${path}" должно быть > 0, получено ${value}`);
  }
}

// ── Валидаторы по файлам ───────────────────────────────

export function validateConfig(config) {
  const ctx = 'config.json';
  assertPositive(config, 'tick_rate_ms',            ctx);
  assertPositive(config, 'start.units',             ctx);
  assertField   (config, 'start.food',    'number', ctx);
  assertField   (config, 'start.water',   'number', ctx);
  assertField   (config, 'start.happiness', 'number', ctx);
  assertPositive(config, 'aging.child_ticks',       ctx);
  assertPositive(config, 'aging.adult_ticks',       ctx);
  assertPositive(config, 'aging.veteran_ticks',     ctx);
  assertPositive(config, 'veteran_multiplier',      ctx);
  assertPositive(config, 'waves.first_wave_min_ticks', ctx);
  assertPositive(config, 'waves.first_wave_max_ticks', ctx);
  assertField   (config, 'happiness.min',  'number', ctx);
  assertField   (config, 'happiness.max',  'number', ctx);

  if (config.happiness.min >= config.happiness.max) {
    throw new Error(`[validator] config.json: happiness.min должен быть < max`);
  }
  if (!Array.isArray(config.speed_multipliers) || config.speed_multipliers.length === 0) {
    throw new Error(`[validator] config.json: speed_multipliers должен быть непустым массивом`);
  }

  log.info('validator', 'config.json — ОК');
}

export function validateUnitsData(unitsData) {
  const ctx = 'units-data.json';
  const requiredClasses = ['worker', 'soldier', 'engineer', 'hunter', 'farmer'];

  if (!unitsData.classes) {
    throw new Error(`[validator] ${ctx}: отсутствует поле "classes"`);
  }

  for (const cls of requiredClasses) {
    if (!unitsData.classes[cls]) {
      throw new Error(`[validator] ${ctx}: отсутствует класс "${cls}"`);
    }

    const classData = unitsData.classes[cls];
    assertPositive(classData, 'hp', `${ctx}/classes/${cls}`);
    assertField(classData, 'gatheringRate', 'number', `${ctx}/classes/${cls}`);
  }

  log.info('validator', `${ctx} — ОК`);
}

export function validateBuildingsData(buildingsData) {
  const ctx = 'buildings.json';

  if (!buildingsData['shelter']) {
    throw new Error(`[validator] ${ctx}: отсутствует обязательное здание "shelter"`);
  }
  if (!buildingsData['admin_center']) {
    throw new Error(`[validator] ${ctx}: отсутствует обязательное здание "admin_center"`);
  }

  for (const [type, data] of Object.entries(buildingsData)) {
    if (!data.cost || typeof data.cost !== 'object') {
      throw new Error(`[validator] ${ctx}/${type}: отсутствует поле "cost"`);
    }
    assertField(data, 'build_time', 'number', `${ctx}/${type}`);
  }

  log.info('validator', 'buildings.json — ОК');
}

// ── Главная точка валидации ────────────────────────────

// Вызывается из main.js после загрузки всех данных.
// Принимает объект { config, unitsData, buildings, ... }
// Бросает Error при первой же проблеме.
export function validateAllData({ config, unitsData, buildings }) {
  log.info('validator', 'Проверка конфигов...');
  validateConfig(config);
  if (unitsData) validateUnitsData(unitsData);
  if (buildings) validateBuildingsData(buildings);
  log.info('validator', 'Все конфиги валидны. Можно запускать игру.');
}
