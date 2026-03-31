// ui/hud/time-panel.js
// Панель времени: день и часы.

import { formatClockTime } from '../../utils/time-format.js';

// Обновляет панель времени
export function updateTimePanel(state, elements) {
  if (elements.day) {
    elements.day.textContent = state.time.day;
  }
  if (elements.time) {
    elements.time.textContent = formatClockTime(state.time.hour, state.time.minute);
  }
}
