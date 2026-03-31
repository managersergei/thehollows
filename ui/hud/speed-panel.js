// ui/hud/speed-panel.js
// Панель скорости игры.

const SPEED_SUFFIX = 'x';

// Обновляет панель скорости
export function updateSpeedPanel(speed, elements) {
  if (elements.speed) {
    elements.speed.textContent = `${speed}${SPEED_SUFFIX}`;
  }
}
