// utils/math.js
// Чистые функции. Без состояния, без побочных эффектов.
// Импортируй где нужно — эти функции не знают об игре.

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Возвращает true с вероятностью probability (0.0 – 1.0)
export function chance(probability) {
  return Math.random() < probability;
}

// Линейная интерполяция: t=0 → a, t=1 → b
export function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

// Округление до N знаков после запятой
export function round(value, decimals = 2) {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

// Перевод тиков в игровое время { day, hour, minute }
export function ticksToTime(ticks, tickRateMs = 1000) {
  const totalSeconds = Math.floor((ticks * tickRateMs) / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours   = Math.floor(totalMinutes / 60);
  return {
    day:    Math.floor(totalHours / 24),
    hour:   totalHours % 24,
    minute: totalMinutes % 60,
  };
}

// Форматирование игрового времени для UI
export function formatTime(ticks, tickRateMs = 1000) {
  const { day, hour, minute } = ticksToTime(ticks, tickRateMs);
  const h = String(hour).padStart(2, '0');
  const m = String(minute).padStart(2, '0');
  return `День ${day + 1}, ${h}:${m}`;
}
