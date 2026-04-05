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
  const ctx = 'config-data.js';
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
    throw new Error(`[validator] config-data.js: happiness.min должен быть < max`);
  }
  if (!Array.isArray(config.speed_multipliers) || config.speed_multipliers.length === 0) {
    throw new Error(`[validator] config-data.js: speed_multipliers должен быть непустым массивом`);
  }

  log.info('validator', 'config-data.js — ОК');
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

// ── Валидаторы для Building System ────────────────────

/**
 * Валидация здания (для добавления в БД)
 * @param {Object} building
 * @returns {Object} Валидированный объект
 */
export function validateBuilding(building) {
  const ctx = 'validateBuilding';
  
  if (!building.id || typeof building.id !== 'string') {
    throw new Error(`${ctx}: отсутствует или неверный id`);
  }
  if (typeof building.x !== 'number') {
    throw new Error(`${ctx}: x должен быть числом`);
  }
  if (typeof building.y !== 'number') {
    throw new Error(`${ctx}: y должен быть числом`);
  }
  if (building.name && typeof building.name !== 'string') {
    throw new Error(`${ctx}: name должен быть строкой`);
  }
  if (building.category && typeof building.category !== 'string') {
    throw new Error(`${ctx}: category должен быть строкой`);
  }
  
  return building;
}

/**
 * Валидация места постройки (building spot)
 * @param {Object} spot
 * @returns {Object} Валидированный объект
 */
export function validateBuildingSpot(spot) {
  const ctx = 'validateBuildingSpot';
  
  if (!spot.id || typeof spot.id !== 'string') {
    throw new Error(`${ctx}: отсутствует или неверный id`);
  }
  if (typeof spot.x !== 'number') {
    throw new Error(`${ctx}: x должен быть числом`);
  }
  if (typeof spot.y !== 'number') {
    throw new Error(`${ctx}: y должен быть числом`);
  }
  if (spot.type && typeof spot.type !== 'string') {
    throw new Error(`${ctx}: type должен быть строкой`);
  }
  if (spot.buildingId && typeof spot.buildingId !== 'string') {
    throw new Error(`${ctx}: buildingId должен быть строкой`);
  }
  
  return spot;
}

/**
 * Валидация улучшения здания (building upgrade)
 * @param {Object} upgrade
 * @returns {Object} Валидированный объект
 */
export function validateBuildingUpgrade(upgrade) {
  const ctx = 'validateBuildingUpgrade';
  
  if (!upgrade.id || typeof upgrade.id !== 'string') {
    throw new Error(`${ctx}: отсутствует или неверный id`);
  }
  if (upgrade.buildingId && typeof upgrade.buildingId !== 'string') {
    throw new Error(`${ctx}: buildingId должен быть строкой`);
  }
  if (typeof upgrade.tier !== 'number') {
    throw new Error(`${ctx}: tier должен быть числом`);
  }
  if (upgrade.effects && !Array.isArray(upgrade.effects)) {
    throw new Error(`${ctx}: effects должен быть массивом`);
  }
  
  return upgrade;
}

/**
 * Валидация требования для улучшения здания
 * @param {Object} req
 * @returns {Object} Валидированный объект
 */
export function validateBuildingUpgradeRequirement(req) {
  const ctx = 'validateBuildingUpgradeRequirement';
  
  if (!req.id || typeof req.id !== 'string') {
    throw new Error(`${ctx}: отсутствует или неверный id`);
  }
  if (req.upgradeId && typeof req.upgradeId !== 'string') {
    throw new Error(`${ctx}: upgradeId должен быть строкой`);
  }
  if (req.type && typeof req.type !== 'string') {
    throw new Error(`${ctx}: type должен быть строкой`);
  }
  if (req.resource && typeof req.resource !== 'string') {
    throw new Error(`${ctx}: resource должен быть строкой`);
  }
  if (typeof req.amount !== 'number') {
    throw new Error(`${ctx}: amount должен быть числом`);
  }
  
  return req;
}
