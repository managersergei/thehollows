// utils/time-format.js
// Форматирование игрового времени для отображения в UI.

import { clamp } from './math.js';

// Форматирует часы и минуты в строку "HH:MM"
export function formatClockTime(hour, minute) {
  const h = String(hour).padStart(2, '0');
  const m = String(minute).padStart(2, '0');
  return `${h}:${m}`;
}
