// systems/resources.js
// Система добычи и потребления ресурсов.
// Порядок в loop.js: после input-queue, до units.
// ВАЖНО: НЕ импортируем gameState! Получаем как параметр.

import { UNIT_STATUS, UNIT_AGE, GATHER_STATUS, SPOT_STATUS } from '../utils/constants.js';
import { log } from '../utils/logger.js';

// Кэш конфига gathering (заполняется при инициализации)
let gatheringConfig = null;

// Инициализация resourceSpots из загруженного JSON (принимает state)
export function initResourceSpots(state, spotsConfig) {
  if (!spotsConfig || !spotsConfig.spots) return;
  
  state.resourceSpots = spotsConfig.spots.map(spot => ({
    id:         spot.id,
    type:       spot.type,
    name:       spot.name,
    totalAmount: spot.totalAmount,
    remaining:  spot.totalAmount,
    baseRate:   spot.baseRate,
    status:     spot.available ? SPOT_STATUS.ACTIVE : SPOT_STATUS.LOCKED,
    workers:    [],  // ID юнитов
    requiresTech: spot.requiresTech || null,
  }));
  
  log.info('resources', `Загружено ${state.resourceSpots.length} точек ресурсов`);
}

// Установить конфиг gathering (вызывается из main.js)
export function setGatheringConfig(config) {
  gatheringConfig = config;
}

// Получить всех живых юнитов (принимает state)
function getAliveUnits(state) {
  return state.units.filter(u => u.status !== UNIT_STATUS.DEAD);
}

// Добавить ресурс с проверкой лимита (принимает state)
function addResource(state, type, amount) {
  const resource = state.resources[type];
  if (!resource) return 0;
  
  const prevAmount = resource.amount;
  resource.amount = Math.min(resource.amount + amount, resource.max);
  return resource.amount - prevAmount;
}

// Потребление ресурсов: каждый живой юнит ест и пьёт (принимает state)
function consumeResources(state, deltaMs) {
  const config = gatheringConfig;
  if (!config) return;
  
  const aliveUnits = getAliveUnits(state);
  if (aliveUnits.length === 0) return;
  
  // Нормализация по deltaMs для корректной работы при ускорении игры
  // Базовый tickRate = 1000ms, deltaMs может быть меньше или больше
  const baseTickMs = config.tick_rate_ms || 1000;
  const deltaMultiplier = deltaMs / baseTickMs;
  
  const foodPerTick = config.food_per_unit_per_tick || 0.05;
  const waterPerTick = config.water_per_unit_per_tick || 0.04;
  
  const totalFood = foodPerTick * aliveUnits.length * deltaMultiplier;
  const totalWater = waterPerTick * aliveUnits.length * deltaMultiplier;
  
  // Уменьшаем ресурсы
  state.resources.food.amount = Math.max(0, state.resources.food.amount - totalFood);
  state.resources.water.amount = Math.max(0, state.resources.water.amount - totalWater);
  
  // Проверка на нехватку
  if (state.resources.food.amount === 0) {
    log.warn('resources', 'Еда закончилась!');
  }
  if (state.resources.water.amount === 0) {
    log.warn('resources', 'Вода закончилась!');
  }
}

// Расчёт скорости добычи для юнита
function calculateGatherRate(unit, spot) {
  if (!gatheringConfig) return spot.baseRate;
  
  let rate = spot.baseRate;
  rate *= gatheringConfig.base_rate || 1;
  
  if (unit.age === UNIT_AGE.VETERAN) {
    rate *= gatheringConfig.veteran_multiplier || 1.5;
  }
  
  return rate;
}

// Обработка добычи (принимает state)
function processGathering(state) {
  const config = gatheringConfig;
  if (!config) return;
  
  for (const spot of state.resourceSpots) {
    if (spot.status === SPOT_STATUS.DEPLETED) continue;
    if (spot.workers.length === 0) continue;
    
    let totalGathered = 0;
    
    for (const unitId of spot.workers) {
      const unit = state.units.find(u => u.id === unitId);
      if (!unit || unit.status === UNIT_STATUS.DEAD) continue;
      
      const rate = calculateGatherRate(unit, spot);
      const gathered = Math.min(rate, spot.remaining);
      totalGathered += gathered;
      spot.remaining -= gathered;
      
      if (unit.gathering) {
        unit.gathering.rate = rate;
      }
    }
    
    if (totalGathered > 0) {
      addResource(state, spot.type, totalGathered);
    }
    
    if (spot.remaining <= 0) {
      spot.status = SPOT_STATUS.DEPLETED;
      spot.remaining = 0;
      log.info('resources', `Точка ${spot.name} истощена`);
      
      for (const unitId of spot.workers) {
        const unit = state.units.find(u => u.id === unitId);
        if (unit) {
          unit.status = UNIT_STATUS.IDLE;
          if (unit.gathering) {
            unit.gathering.spotId = null;
          }
        }
      }
      spot.workers = [];
    }
  }
}

// Назначить юнита на точку ресурсов (принимает state)
export function assignWorkerToSpot(state, unitId, spotId) {
  const unit = state.units.find(u => u.id === unitId);
  const spot = state.resourceSpots.find(s => s.id === spotId);
  
  if (!unit || !spot) {
    log.warn('resources', `Не удалось назначить: unit=${unitId}, spot=${spotId}`);
    return false;
  }
  
  if (spot.status !== SPOT_STATUS.ACTIVE) {
    log.warn('resources', `Точка ${spot.name} недоступна для работы`);
    return false;
  }
  
  if (!unit.gathering) {
    unit.gathering = { spotId: null, rate: spot.baseRate };
  }
  
  if (unit.gathering.spotId) {
    unassignWorkerFromSpot(state, unitId);
  }
  
  spot.workers.push(unitId);
  unit.gathering.spotId = spotId;
  unit.status = UNIT_STATUS.WORKING;
  
  log.debug('resources', `Юнит ${unitId} назначен на ${spot.name}`);
  state.dirty = true;
  return true;
}

// Убрать юнита с точки ресурсов (принимает state)
export function unassignWorkerFromSpot(state, unitId) {
  const unit = state.units.find(u => u.id === unitId);
  if (!unit || !unit.gathering || !unit.gathering.spotId) return false;
  
  const spot = state.resourceSpots.find(s => s.id === unit.gathering.spotId);
  if (spot) {
    spot.workers = spot.workers.filter(id => id !== unitId);
  }
  
  unit.gathering.spotId = null;
  unit.status = UNIT_STATUS.IDLE;
  
  log.debug('resources', `Юнит ${unitId} снят с работы`);
  state.dirty = true;
  return true;
}

// Получить информацию о точке ресурсов для UI (принимает state)
export function getSpotInfo(state, spotId) {
  const spot = state.resourceSpots.find(s => s.id === spotId);
  if (!spot) return null;
  
  const workersInfo = spot.workers.map(unitId => {
    const unit = state.units.find(u => u.id === unitId);
    if (!unit) return null;
    
    return {
      id: unit.id,
      name: `${unit.class} #${unit.id.split('_')[1]}`,
      status: unit.status,
      gatherStatus: unit.gathering?.status || GATHER_STATUS.WORKING,
      rate: unit.gathering?.rate || spot.baseRate,
    };
  }).filter(Boolean);
  
  const totalRate = workersInfo.reduce((sum, w) => sum + w.rate, 0);
  
  return {
    id: spot.id,
    type: spot.type,
    name: spot.name,
    status: spot.status,
    totalAmount: spot.totalAmount,
    remaining: spot.remaining,
    baseRate: spot.baseRate,
    workersCount: spot.workers.length,
    workers: workersInfo,
    totalRate: totalRate,
    isGathering: spot.workers.length > 0,
  };
}

// Главная функция тика — вызывается из loop.js
export function updateResources(state, deltaMs) {
  consumeResources(state, deltaMs);
  processGathering(state);
}
