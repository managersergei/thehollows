// systems/resources.js
// Система добычи и потребления ресурсов.
// Порядок в loop.js: после input-queue, до units.

import { gameState } from '../core/state.js';
import { UNIT_STATUS, UNIT_AGE, GATHER_STATUS, SPOT_STATUS } from '../utils/constants.js';
import { log } from '../utils/logger.js';

// Кэш конфига gathering (заполняется при инициализации)
let gatheringConfig = null;

// Инициализация resourceSpots из загруженного JSON
export function initResourceSpots(spotsConfig) {
  if (!spotsConfig || !spotsConfig.spots) return;
  
  gameState.resourceSpots = spotsConfig.spots.map(spot => ({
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
  
  log.info('resources', `Загружено ${gameState.resourceSpots.length} точек ресурсов`);
}

// Установить конфиг gathering (вызывается из main.js)
export function setGatheringConfig(config) {
  gatheringConfig = config;
}

// Получить всех живых юнитов
function getAliveUnits() {
  return gameState.units.filter(u => u.status !== UNIT_STATUS.DEAD);
}

// Добавить ресурс с проверкой лимита
function addResource(type, amount) {
  const resource = gameState.resources[type];
  if (!resource) return 0;
  
  const prevAmount = resource.amount;
  resource.amount = Math.min(resource.amount + amount, resource.max);
  return resource.amount - prevAmount; // возвращает реально добавленное
}

// Потребление ресурсов: каждый живой юнит ест и пьёт
function consumeResources(deltaMs) {
  const config = gatheringConfig;
  if (!config) return;
  
  const aliveUnits = getAliveUnits();
  if (aliveUnits.length === 0) return;
  
  const foodPerTick = config.food_per_unit_per_tick || 0.05;
  const waterPerTick = config.water_per_unit_per_tick || 0.04;
  
  const totalFood = foodPerTick * aliveUnits.length;
  const totalWater = waterPerTick * aliveUnits.length;
  
  // Уменьшаем ресурсы
  gameState.resources.food.amount = Math.max(0, gameState.resources.food.amount - totalFood);
  gameState.resources.water.amount = Math.max(0, gameState.resources.water.amount - totalWater);
  
  // Проверка на нехватку — логируем
  if (gameState.resources.food.amount === 0) {
    log.warn('resources', 'Еда закончилась!');
  }
  if (gameState.resources.water.amount === 0) {
    log.warn('resources', 'Вода закончилась!');
  }
}

// Расчёт скорости добычи для юнита
function calculateGatherRate(unit, spot) {
  if (!gatheringConfig) return spot.baseRate;
  
  let rate = spot.baseRate;
  
  // Базовый модификатор
  rate *= gatheringConfig.base_rate || 1;
  
  // Модификатор за возраст (ветеран)
  if (unit.age === UNIT_AGE.VETERAN) {
    rate *= gatheringConfig.veteran_multiplier || 1.5;
  }
  
  return rate;
}

// Обработка добычи: юниты на точках генерируют ресурсы
function processGathering() {
  const config = gatheringConfig;
  if (!config) return;
  
  for (const spot of gameState.resourceSpots) {
    if (spot.status === SPOT_STATUS.DEPLETED) continue;
    if (spot.workers.length === 0) continue;
    
    // Подсчёт общего количества добытого
    let totalGathered = 0;
    
    for (const unitId of spot.workers) {
      const unit = gameState.units.find(u => u.id === unitId);
      if (!unit || unit.status === UNIT_STATUS.DEAD) continue;
      
      const rate = calculateGatherRate(unit, spot);
      const gathered = Math.min(rate, spot.remaining);
      totalGathered += gathered;
      spot.remaining -= gathered;
      
      // Обновляем статус добычи в юните
      if (unit.gathering) {
        unit.gathering.rate = rate;
      }
    }
    
    // Добавляем ресурс в хранилище
    if (totalGathered > 0) {
      addResource(spot.type, totalGathered);
    }
    
    // Проверка на истощение
    if (spot.remaining <= 0) {
      spot.status = SPOT_STATUS.DEPLETED;
      spot.remaining = 0;
      log.info('resources', `Точка ${spot.name} истощена`);
      
      // Освобождаем рабочих
      for (const unitId of spot.workers) {
        const unit = gameState.units.find(u => u.id === unitId);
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

// Назначить юнита на точку ресурсов
export function assignWorkerToSpot(unitId, spotId) {
  const unit = gameState.units.find(u => u.id === unitId);
  const spot = gameState.resourceSpots.find(s => s.id === spotId);
  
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
  
  // Если уже работает где-то — сначала убрать
  if (unit.gathering.spotId) {
    unassignWorkerFromSpot(unitId);
  }
  
  // Назначаем
  spot.workers.push(unitId);
  unit.gathering.spotId = spotId;
  unit.status = UNIT_STATUS.WORKING;
  
  log.debug('resources', `Юнит ${unitId} назначен на ${spot.name}`);
  gameState.dirty = true;
  return true;
}

// Убрать юнита с точки ресурсов
export function unassignWorkerFromSpot(unitId) {
  const unit = gameState.units.find(u => u.id === unitId);
  if (!unit || !unit.gathering || !unit.gathering.spotId) return false;
  
  const spot = gameState.resourceSpots.find(s => s.id === unit.gathering.spotId);
  if (spot) {
    spot.workers = spot.workers.filter(id => id !== unitId);
  }
  
  unit.gathering.spotId = null;
  unit.status = UNIT_STATUS.IDLE;
  
  log.debug('resources', `Юнит ${unitId} снят с работы`);
  gameState.dirty = true;
  return true;
}

// Получить информацию о точке ресурсов для UI
export function getSpotInfo(spotId) {
  const spot = gameState.resourceSpots.find(s => s.id === spotId);
  if (!spot) return null;
  
  // Собрать информацию о рабочих
  const workersInfo = spot.workers.map(unitId => {
    const unit = gameState.units.find(u => u.id === unitId);
    if (!unit) return null;
    
    return {
      id: unit.id,
      name: `${unit.class} #${unit.id.split('_')[1]}`,
      status: unit.status,
      gatherStatus: unit.gathering?.status || GATHER_STATUS.WORKING,
      rate: unit.gathering?.rate || spot.baseRate,
    };
  }).filter(Boolean);
  
  // Подсчёт общей скорости добычи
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
export function updateResources(gameStateRef, deltaMs) {
  // Потребление: каждый живой юнит ест и пьёт
  consumeResources(deltaMs);
  
  // Добыча: рабочие на точках генерируют ресурсы
  processGathering();
  
  // Если изменились ресурсы — пометить для перерисовки
  // (dirty флаг уже выставляется в addResource/assignWorkerToSpot)
}
