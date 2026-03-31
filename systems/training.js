// systems/training.js
// Система обучения юнитов: переклассификация через центр карьеры.
// Юнит отправляется на обучение и через trainingTime тиков получает новый класс.

import { UNIT_STATUS, UNIT_AGE, UNIT_CLASS, TRAINING_STATUS, GAME_EVENT } from '../utils/constants.js';
import { gameEvents } from '../events/game-events.js';
import { log } from '../utils/logger.js';
import { getClassStats } from '../core/unit-factory.js';

// Кэш конфига обучения (заполняется при инициализации)
let trainingConfig = null;

// Установить конфиг обучения (вызывается из main.js)
export function setTrainingConfig(config) {
  trainingConfig = config;
}

/**
 * Проверить, может ли юнит начать обучение.
 * @param {Object} unit - Юнит
 * @returns {Object} { canTrain: boolean, reason: string }
 */
function canStartTraining(unit) {
  // Дети не могут обучаться
  if (unit.age === UNIT_AGE.CHILD) {
    return { canTrain: false, reason: 'Дети не могут обучаться' };
  }

  // Мёртвые не могут обучаться
  if (unit.status === UNIT_STATUS.DEAD) {
    return { canTrain: false, reason: 'Мёртвые не могут обучаться' };
  }

  // Уже обучается
  if (unit.training && unit.training.status !== TRAINING_STATUS.NONE) {
    return { canTrain: false, reason: 'Юнит уже обучается' };
  }

  // Нельзя обучиться на тот же класс
  // (Можно добавить проверку если нужна)

  return { canTrain: true, reason: '' };
}

/**
 * Начать обучение юнита на новый класс.
 * @param {Object} state - gameState
 * @param {string} unitId - ID юнита
 * @param {string} targetClass - Целевой класс из UNIT_CLASS
 * @returns {boolean} Успешно ли начато обучение
 */
export function startTraining(state, unitId, targetClass) {
  const unit = state.units.find(u => u.id === unitId);
  if (!unit) {
    log.warn('training', `Юнит ${unitId} не найден`);
    return false;
  }

  // Проверяем возможность обучения
  const { canTrain, reason } = canStartTraining(unit);
  if (!canTrain) {
    log.warn('training', `Не могу начать обучение юнита ${unitId}: ${reason}`);
    return false;
  }

  // Получаем время обучения из характеристик класса
  const classStats = getClassStats(targetClass);
  const trainingTime = classStats.trainingTime || 50;

  // Создаём объект обучения
  unit.training = {
    targetClass,
    ticksLeft: trainingTime,
    status: TRAINING_STATUS.TRAINING,
  };

  // Статус юнита — обучается (временно не работает)
  unit.status = UNIT_STATUS.TRAINING;
  unit.task = null;
  
  // Отключаем от точки ресурсов если был привязан
  if (unit.gathering && unit.gathering.spotId) {
    unit.gathering.spotId = null;
  }

  gameEvents.emit(GAME_EVENT.UNIT_TRAINING_START, {
    unitId,
    fromClass: unit.class,
    toClass: targetClass,
    duration: trainingTime,
  });

  state.dirty = true;
  log.info('training', `Юнит ${unitId} начал обучение: ${unit.class} → ${targetClass} (${trainingTime} тиков)`);
  return true;
}

/**
 * Обработка тика для обучения — уменьшаем время обучения.
 * @param {Object} state - gameState
 */
function processTraining(state) {
  for (const unit of state.units) {
    // Пропускаем если не обучается
    if (!unit.training || unit.training.status === TRAINING_STATUS.NONE) {
      continue;
    }

    // Пропускаем мёртвых
    if (unit.status === UNIT_STATUS.DEAD) {
      // Отменяем обучение
      unit.training = null;
      continue;
    }

    // Проверяем что юнит ещё жив и обучается
    if (unit.status !== UNIT_STATUS.TRAINING) {
      continue;
    }

    // Уменьшаем оставшееся время
    unit.training.ticksLeft--;

    // Проверяем завершение
    if (unit.training.ticksLeft <= 0) {
      completeTraining(state, unit);
    }
  }
}

/**
 * Завершить обучение юнита — сменить класс.
 * @param {Object} state - gameState
 * @param {Object} unit - Юнит
 */
function completeTraining(state, unit) {
  const targetClass = unit.training.targetClass;
  const oldClass = unit.class;

  // Меняем класс
  unit.class = targetClass;
  unit.training = null;
  unit.status = UNIT_STATUS.IDLE;

  // Обновляем характеристики добычи
  const newStats = getClassStats(targetClass);
  if (unit.gathering) {
    unit.gathering.rate = newStats.gatheringRate;
  }

  gameEvents.emit(GAME_EVENT.UNIT_TRAINING_COMPLETE, {
    unitId: unit.id,
    fromClass: oldClass,
    toClass: targetClass,
  });

  state.dirty = true;
  log.info('training', `Юнит ${unit.id} завершил обучение: ${oldClass} → ${targetClass}`);
}

/**
 * Отменить обучение юнита.
 * @param {Object} state - gameState
 * @param {string} unitId - ID юнита
 * @returns {boolean} Успешно ли отменено
 */
export function cancelTraining(state, unitId) {
  const unit = state.units.find(u => u.id === unitId);
  if (!unit) {
    log.warn('training', `Юнит ${unitId} не найден для отмены обучения`);
    return false;
  }

  if (!unit.training || unit.training.status === TRAINING_STATUS.NONE) {
    log.warn('training', `Юнит ${unitId} не обучается — нечего отменять`);
    return false;
  }

  const oldStatus = unit.status;
  unit.training = null;
  unit.status = UNIT_STATUS.IDLE;

  state.dirty = true;
  log.info('training', `Обучение юнита ${unitId} отменено (был статус: ${oldStatus})`);
  return true;
}

/**
 * Получить информацию об обучении юнита для UI.
 * @param {Object} state - gameState
 * @param {string} unitId - ID юнита
 * @returns {Object|null} Информация об обучении или null
 */
export function getTrainingInfo(state, unitId) {
  const unit = state.units.find(u => u.id === unitId);
  if (!unit || !unit.training) return null;

  return {
    unitId,
    currentClass: unit.class,
    targetClass: unit.training.targetClass,
    ticksLeft: unit.training.ticksLeft,
    status: unit.training.status,
    progress: 100 - Math.round((unit.training.ticksLeft / getClassStats(unit.training.targetClass).trainingTime) * 100),
  };
}

/**
 * Получить всех юнитов на обучении.
 * @param {Object} state - gameState
 * @returns {Array} Массив информации об обучающихся юнитах
 */
export function getTrainingUnits(state) {
  return state.units
    .filter(u => u.training && u.training.status !== TRAINING_STATUS.NONE)
    .map(u => getTrainingInfo(state, u.id));
}

// Главная функция тика — вызывается из loop.js
export function updateTraining(state, deltaMs) {
  processTraining(state);
}
