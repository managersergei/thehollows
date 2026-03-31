// ui/hud/index.js
// Главный модуль HUD. Импортирует все панели и вызывает их.
// ui/ только читает gameState — никогда не пишет.

import { updateTimePanel }       from './time-panel.js';
import { updateResourcesPanel }  from './resources-panel.js';
import { updateHappinessPanel }  from './happiness-panel.js';
import { updateUnitsPanel }     from './units-panel.js';
import { updateSpeedPanel }     from './speed-panel.js';
import { renderMap }             from '../map/index.js';

// Кэш DOM-элементов — получаем один раз при инициализации
const elements = {};

// Инициализация — получить ссылки на DOM-элементы
function initElements() {
  elements.day     = document.getElementById('day');
  elements.time    = document.getElementById('time');
  elements.food    = document.getElementById('food');
  elements.water   = document.getElementById('water');
  elements.wood    = document.getElementById('wood');
  elements.ore     = document.getElementById('ore');
  elements.coal    = document.getElementById('coal');
  elements.happiness = document.getElementById('happiness');
  elements.units   = document.getElementById('units');
  elements.speed   = document.getElementById('speed');
}

// Обновить все элементы HUD
export function updateHUD(state, speed = 1) {
  // Инициализировать элементы при первом вызове
  if (Object.keys(elements).length === 0 || !elements.day) {
    initElements();
  }

  // Вызвать все панели
  updateTimePanel(state, elements);
  updateResourcesPanel(state, elements);
  updateHappinessPanel(state, elements);
  updateUnitsPanel(state, elements);
  updateSpeedPanel(speed, elements);

  // Обновить карту (если есть тайлы)
  if (state.tiles && state.tiles.length > 0) {
    renderMap(state.tiles);
  }
}

// Экспорт по умолчанию — функция обновления
export default updateHUD;
