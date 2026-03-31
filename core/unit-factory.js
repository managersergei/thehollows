// core/unit-factory.js
// Единственное место создания юнитов в игре.
// Импортируется из systems/units.js и events/scripts.js.
// Использует константы из utils/constants.js.
// Характеристики читаются из data/units-data.json.

import { UNIT_STATUS, UNIT_AGE } from '../utils/constants.js';
import { getTileConfig } from './tile-map.js';

// Кэш конфига характеристик юнитов
let _unitsData = null;

// Установить конфиг характеристик юнитов (вызывается из main.js)
export function setUnitsData(data) {
  _unitsData = data;
}

// Генерирует уникальный ID для юнита
export function generateUnitId(state) {
  state.nextUnitId++;
  return `unit_${String(state.nextUnitId).padStart(3, '0')}`;
}

// Получить характеристики юнита по классу (экспортируется для reuse в других системах)
export function getClassStats(unitClass) {
  if (!_unitsData || !_unitsData.classes) {
    // Fallback если конфиг не загружен
    return { hp: 100, gatheringRate: 1.0, gatheringType: ['wood', 'ore', 'water', 'coal'], trainingTime: 50 };
  }
  const stats = _unitsData.classes[unitClass] || { hp: 100, gatheringRate: 1.0 };
  // Добавляем дефолты если не указаны
  return {
    hp: stats.hp || 100,
    gatheringRate: stats.gatheringRate || 1.0,
    gatheringType: stats.gatheringType || ['wood', 'ore', 'water', 'coal'],
    trainingTime: stats.trainingTime || 50,
  };
}

// Получить случайную позицию рядом с центром карты
function getRandomPositionNearCenter() {
  const config = getTileConfig();
  if (!config || !config.map) {
    // Fallback: центр видимой области если карта ещё не инициализирована
    return { x: 10, y: 10 };
  }
  
  const { centerX, centerY, visibleRadius } = config.map;
  const offset = Math.min(2, Math.max(1, Math.floor(visibleRadius / 5)));
  
  return {
    x: centerX + Math.floor(Math.random() * (offset * 2 + 1)) - offset,
    y: centerY + Math.floor(Math.random() * (offset * 2 + 1)) - offset,
  };
}

// Создаёт нового юнита с заданными параметрами
export function createUnit(state, unitClass, unitSex, age = UNIT_AGE.ADULT) {
  const stats = getClassStats(unitClass);
  const maxHpMultiplier = _unitsData?.defaults?.maxHpMultiplier || 1.0;
  const { x, y } = getRandomPositionNearCenter();

  return {
    id:         generateUnitId(state),
    class:      unitClass,
    sex:        unitSex,
    age:        age,
    status:     UNIT_STATUS.IDLE,
    task:       null,
    hp:         stats.hp,
    maxHp:      Math.floor(stats.hp * maxHpMultiplier),
    buildingId: null,
    ageTicks:   0,          // Счётчик тиков с последнего возраста (для старения)
    training:   null,       // { targetClass, ticksLeft, status } - null если не обучается
    gathering: {
      spotId: null,
      rate:   stats.gatheringRate,
    },
    x,  // Позиция на карте (tile координаты)
    y,
  };
}
