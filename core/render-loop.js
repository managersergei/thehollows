// core/render-loop.js
// Рендер-луп на requestAnimationFrame для плавной анимации.
// Работает независимо от игровых тиков.

import { gameState } from './state.js';
import { log } from '../utils/logger.js';
import { renderMap } from '../ui/map/renderer.js';
import { UNIT_STATUS } from '../utils/constants.js';
import { lerp } from '../utils/math.js';

let animationFrameId = null;
let isRunning = false;
let lastTime = 0;

// Скорость интерполяции в пикселях в секунду (должна совпадать с movement speed)
const INTERPOLATION_SPEED = 64; // пикселей в секунду

/**
 * Интерполяция позиции юнита к цели
 * @param {number} dt — delta time в миллисекундах
 */
function updateInterpolation(dt) {
  const units = gameState.units;
  if (!units) return;

  for (const unit of units) {
    // Пропускаем мёртвым
    if (unit.status === UNIT_STATUS.DEAD) continue;
    if (!unit.movement) continue;
    
    const mv = unit.movement;
    
    // Если нет цели — пропускаем
    if (mv.targetRenderX === null || mv.targetRenderY === null) continue;
    
    // Вычисляем расстояние до цели
    const dist = Math.sqrt(
      Math.pow(mv.targetRenderX - unit.renderX, 2) +
      Math.pow(mv.targetRenderY - unit.renderY, 2)
    );
    
    // Если уже у цели
    if (dist < 1) {
      unit.renderX = mv.targetRenderX;
      unit.renderY = mv.targetRenderY;
      continue;
    }
    
    // Вычисляем сколько можем пройти за этот кадр
    const moveAmount = INTERPOLATION_SPEED * (dt / 1000);
    
    // Если можем дойти за этот кадр
    if (moveAmount >= dist) {
      unit.renderX = mv.targetRenderX;
      unit.renderY = mv.targetRenderY;
    } else {
      // Плавно приближаемся
      const ratio = moveAmount / dist;
      unit.renderX = lerp(unit.renderX, mv.targetRenderX, ratio);
      unit.renderY = lerp(unit.renderY, mv.targetRenderY, ratio);
    }
    
    // Обновляем анимацию по пройденному расстоянию
    if (unit.animator && unit.animator.isLoaded()) {
      unit.animator.updateByDistance(moveAmount);
    }
  }
}

/**
 * Обновить анимации всех юнитов
 * @param {number} dt — delta time в миллисекундах
 */
function updateAnimations(dt) {
  const units = gameState.units;
  if (!units) return;

  for (const unit of units) {
    // Пропускаем мёртвых
    if (unit.status === UNIT_STATUS.DEAD) continue;
    
    // Если есть аниматор — обновляем для idle юнитов
    if (unit.animator && unit.animator.isLoaded()) {
      // Для idle юнитов — анимация по времени
      if (unit.status === UNIT_STATUS.IDLE || 
          unit.status === UNIT_STATUS.WANDERING || 
          (unit.movement && unit.movement.isWaiting)) {
        unit.animator.update(dt);
      }
    }
  }
}

/**
 * Главный рендер-луп
 * @param {number} timestamp — время от requestAnimationFrame
 */
function renderLoop(timestamp) {
  if (!isRunning) return;

  // Вычисляем delta time
  const dt = lastTime ? timestamp - lastTime : 16;
  lastTime = timestamp;

  // 1. Интерполяция позиций юнитов (плавное движение)
  updateInterpolation(dt);
  
  // 2. Обновляем анимации спрайтов
  updateAnimations(dt);

  // 3. Отрисовываем карту
  renderMap();

  // Планируем следующий кадр
  animationFrameId = requestAnimationFrame(renderLoop);
}

/**
 * Запустить рендер-луп
 */
export function startRenderLoop() {
  if (isRunning) return;
  
  isRunning = true;
  lastTime = 0;
  animationFrameId = requestAnimationFrame(renderLoop);
  log.info('render-loop', 'Рендер-луп запущен (requestAnimationFrame)');
}

/**
 * Остановить рендер-луп
 */
export function stopRenderLoop() {
  if (!isRunning) return;
  
  isRunning = false;
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
  }
  log.info('render-loop', 'Рендер-луп остановлен');
}

/**
 * Проверить работает ли луп
 * @returns {boolean}
 */
export function isRenderLoopRunning() {
  return isRunning;
}
