// ui/hud.js
// Обновляет HTML-элементы HUD данными из gameState.
// ui/ только читает gameState — никогда не пишет.

import { UNIT_STATUS } from '../utils/constants.js';

// Кэш DOM-элементов — получаем один раз при инициализации
const elements = {};

// Инициализация — получить ссылки на DOM-элементы
function initElements() {
  elements.day = document.getElementById('day');
  elements.time = document.getElementById('time');
  elements.food = document.getElementById('food');
  elements.water = document.getElementById('water');
  elements.wood = document.getElementById('wood');
  elements.ore = document.getElementById('ore');
  elements.coal = document.getElementById('coal');
  elements.happiness = document.getElementById('happiness');
  elements.units = document.getElementById('units');
  elements.speed = document.getElementById('speed');
}

// Форматирование времени: HH:MM
function formatTime(hour, minute) {
  const h = String(hour).padStart(2, '0');
  const m = String(minute).padStart(2, '0');
  return `${h}:${m}`;
}

// Получить количество живых юнитов (принимает state как параметр)
function getAliveUnitsCount(state) {
  if (!state || !state.units) return 0;
  return state.units.filter(u => u.status !== UNIT_STATUS.DEAD).length;
}

// Обновить все элементы HUD
export function updateHUD(state, speed = 1) {
  // Инициализировать элементы при первом вызове
  if (Object.keys(elements).length === 0 || !elements.day) {
    initElements();
  }

  // Время
  if (elements.day) {
    elements.day.textContent = state.time.day;
  }
  if (elements.time) {
    elements.time.textContent = formatTime(state.time.hour, state.time.minute);
  }

  // Ресурсы
  if (elements.food) {
    elements.food.textContent = `${Math.floor(state.resources.food.amount)}/${state.resources.food.max}`;
  }
  if (elements.water) {
    elements.water.textContent = `${Math.floor(state.resources.water.amount)}/${state.resources.water.max}`;
  }
  if (elements.wood) {
    elements.wood.textContent = `${Math.floor(state.resources.wood.amount)}/${state.resources.wood.max}`;
  }
  if (elements.ore) {
    elements.ore.textContent = `${Math.floor(state.resources.ore.amount)}/${state.resources.ore.max}`;
  }
  if (elements.coal) {
    elements.coal.textContent = `${Math.floor(state.resources.coal.amount)}/${state.resources.coal.max}`;
  }

  // Счастье
  if (elements.happiness) {
    elements.happiness.textContent = `${Math.floor(state.happiness)}/100`;
  }

  // Юниты
  if (elements.units) {
    const alive = getAliveUnitsCount(state);
    const total = state.units.length;
    elements.units.textContent = `${alive}/${total}`;
  }

  // Скорость
  if (elements.speed) {
    elements.speed.textContent = `${speed}x`;
  }
}

// Экспорт по умолчанию — функция обновления
export default updateHUD;
