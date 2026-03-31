// core/unit-factory.js
// Единственное место создания юнитов в игре.
// Импортируется из systems/units.js и events/scripts.js.
// Использует константы из utils/constants.js.
// Характеристики читаются из data/units-data.json.

import { UNIT_STATUS, UNIT_AGE } from '../utils/constants.js';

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

// Получить характеристики юнита по классу
function getClassStats(unitClass) {
  if (!_unitsData || !_unitsData.classes) {
    // Fallback если конфиг не загружен
    return { hp: 100, gatheringRate: 1.0 };
  }
  return _unitsData.classes[unitClass] || { hp: 100, gatheringRate: 1.0 };
}

// Создаёт нового юнита с заданными параметрами
export function createUnit(state, unitClass, unitSex, age = UNIT_AGE.ADULT) {
  const stats = getClassStats(unitClass);
  const maxHpMultiplier = _unitsData?.defaults?.maxHpMultiplier || 1.0;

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
    gathering: {
      spotId: null,
      rate:   stats.gatheringRate,
    },
  };
}
