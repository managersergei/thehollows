// utils/unit-helpers.js
// Вспомогательные функции для работы с юнитами.
// Вынесены сюда чтобы избежать дублирования между systems/.

import { UNIT_STATUS, UNIT_AGE } from './constants.js';

/**
 * Получить всех живых (не мёртвых) юнитов.
 * @param {Object} state - gameState
 * @returns {Array} Массив живых юнитов
 */
export function getAliveUnits(state) {
  return state.units.filter(u => u.status !== UNIT_STATUS.DEAD);
}

/**
 * Получить всех работающих юнитов (взрослые + ветераны, не дети).
 * @param {Object} state - gameState
 * @returns {Array} Массив работоспособных юнитов
 */
export function getWorkers(state) {
  return state.units.filter(u => {
    if (u.status === UNIT_STATUS.DEAD) return false;
    if (u.age === UNIT_AGE.CHILD) return false;
    return true;
  });
}

/**
 * Получить юнитов определённого возраста.
 * @param {Object} state - gameState
 * @param {string} age - Возраст из UNIT_AGE
 * @returns {Array} Массив юнитов этого возраста
 */
export function getUnitsByAge(state, age) {
  return state.units.filter(u => u.age === age && u.status !== UNIT_STATUS.DEAD);
}

/**
 * Получить юнитов определённого класса.
 * @param {Object} state - gameState
 * @param {string} unitClass - Класс из UNIT_CLASS
 * @returns {Array} Массив юнитов этого класса
 */
export function getUnitsByClass(state, unitClass) {
  return state.units.filter(u => u.class === unitClass && u.status !== UNIT_STATUS.DEAD);
}

/**
 * Получить юнитов по статусу.
 * @param {Object} state - gameState
 * @param {string} status - Статус из UNIT_STATUS
 * @returns {Array} Массив юнитов с этим статусом
 */
export function getUnitsByStatus(state, status) {
  return state.units.filter(u => u.status === status);
}

/**
 * Найти юнита по ID.
 * @param {Object} state - gameState
 * @param {string} unitId - ID юнита
 * @returns {Object|null} Юнит или null
 */
export function getUnitById(state, unitId) {
  return state.units.find(u => u.id === unitId) || null;
}

/**
 * Получить статистику по юнитам.
 * @param {Object} state - gameState
 * @returns {Object} Статистика: total, alive, workers, children, byClass
 */
export function getUnitStats(state) {
  const all = state.units;
  const alive = getAliveUnits(state);
  const workers = getWorkers(state);
  const children = getUnitsByAge(state, UNIT_AGE.CHILD);
  
  const byClass = {};
  for (const unit of alive) {
    byClass[unit.class] = (byClass[unit.class] || 0) + 1;
  }
  
  return {
    total: all.length,
    alive: alive.length,
    workers: workers.length,
    children: children.length,
    byClass,
  };
}
