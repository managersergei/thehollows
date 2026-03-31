// ui/hud/units-panel.js
// Панель юнитов: Alive/Total.

import { UNIT_STATUS } from '../../utils/constants.js';

// Получить количество живых юнитов
function getAliveUnitsCount(state) {
  if (!state || !state.units) return 0;
  return state.units.filter(u => u.status !== UNIT_STATUS.DEAD).length;
}

// Обновляет панель юнитов
export function updateUnitsPanel(state, elements) {
  if (elements.units) {
    const alive = getAliveUnitsCount(state);
    const total = state.units.length;
    elements.units.textContent = `${alive}/${total}`;
  }
}
