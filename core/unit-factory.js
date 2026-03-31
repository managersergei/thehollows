// core/unit-factory.js
// Единственное место создания юнитов в игре.
// Импортируется из systems/units.js и events/scripts.js.
// Использует константы из utils/constants.js.

import { UNIT_STATUS, UNIT_AGE } from '../utils/constants.js';

// Генерирует уникальный ID для юнита
export function generateUnitId(state) {
  state.nextUnitId++;
  return `unit_${String(state.nextUnitId).padStart(3, '0')}`;
}

// Создаёт нового юнита с заданными параметрами
export function createUnit(state, unitClass, unitSex, age = UNIT_AGE.ADULT) {
  return {
    id:         generateUnitId(state),
    class:      unitClass,
    sex:        unitSex,
    age:        age,
    status:     UNIT_STATUS.IDLE,
    task:       null,
    hp:         100,
    maxHp:      100,
    buildingId: null,
    gathering: {
      spotId: null,
      rate:   1,
    },
  };
}
