// core/camera.js
// Управление камерой для навигации по изометрической карте.
// Не является системой — это утилита уровня core/.

import { gameState } from './state.js';
import { getTileConfig } from './tile-map.js';
import { log } from '../utils/logger.js';
import { renderMap } from '../ui/map/renderer.js';

// Шаг камеры в пикселях за одно нажатие
const CAMERA_STEP = 50;

// Максимальное смещение камеры (в пикселях от центра)
const CAMERA_BOUNDS = 500;

/**
 * Инициализировать камеру (сбрасывает позицию)
 */
export function initCamera() {
  if (gameState.camera) {
    gameState.camera.offsetX = 0;
    gameState.camera.offsetY = 0;
    log.info('camera', 'Камера инициализирована');
  }
}

/**
 * Сдвинуть камеру на указанное смещение
 * @param {number} dx — смещение по X
 * @param {number} dy — смещение по Y
 */
export function panCamera(dx, dy) {
  if (!gameState.camera) {
    log.warn('camera', 'gameState.camera не инициализирован');
    return;
  }

  // Применить смещение
  gameState.camera.offsetX += dx;
  gameState.camera.offsetY += dy;

  // Ограничить камеру в пределах карты
  clampCamera();

  // Установить dirty флаг для перерисовки
  gameState.dirty = true;

  log.debug('camera', `pan: dx=${dx}, dy=${dy}, offset=(${gameState.camera.offsetX}, ${gameState.camera.offsetY})`);
}

/**
 * Ограничить камеру в пределах допустимой области
 */
function clampCamera() {
  const maxOffset = CAMERA_BOUNDS;

  gameState.camera.offsetX = Math.max(-maxOffset, Math.min(maxOffset, gameState.camera.offsetX));
  gameState.camera.offsetY = Math.max(-maxOffset, Math.min(maxOffset, gameState.camera.offsetY));
}

/**
 * Получить текущее смещение камеры
 * @returns {{ offsetX: number, offsetY: number }}
 */
export function getCameraOffset() {
  if (!gameState.camera) {
    return { offsetX: 0, offsetY: 0 };
  }
  return {
    offsetX: gameState.camera.offsetX,
    offsetY: gameState.camera.offsetY,
  };
}

/**
 * Сбросить позицию камеры в центр
 */
export function resetCamera() {
  if (gameState.camera) {
    gameState.camera.offsetX = 0;
    gameState.camera.offsetY = 0;
    gameState.dirty = true;
    log.info('camera', 'Камера сброшена в центр');
  }
}

/**
 * Обработчик навигации по стрелкам
 * @param {string} direction — 'up', 'down', 'left', 'right'
 */
export function handleArrowKey(direction) {
  switch (direction) {
    case 'up':
      panCamera(0, -CAMERA_STEP);
      break;
    case 'down':
      panCamera(0, CAMERA_STEP);
      break;
    case 'left':
      panCamera(-CAMERA_STEP, 0);
      break;
    case 'right':
      panCamera(CAMERA_STEP, 0);
      break;
    default:
      log.warn('camera', `Неизвестное направление: ${direction}`);
  }

  // Перерисовать карту сразу (работает даже на паузе)
  renderMap();
}
