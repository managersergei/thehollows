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

// Скорость интерполяции - читается из wanderingConfig (80 пикселей/сек)
// Fallback если конфиг не загружен
let interpolationSpeed = 80;

/**
 * Установить скорость интерполяции (вызывается из main.js)
 * @param {number} speed — скорость в пикселях в секунду
 */
export function setInterpolationSpeed(speed) {
  interpolationSpeed = speed || 80;
  log.info('render-loop', `Скорость интерполяции: ${interpolationSpeed} px/s`);
}

/**
 * Интерполяция позиции юнита к цели (ПЛАВНОЕ ДВЖЕНИЕ как в bloggame)
 * @param {number} dt — delta time в миллисекундах
 */
function updateInterpolation(dt) {
  const units = gameState.units;
  if (!units) {
    log.debug('render-loop', 'Нет юнитов в gameState');
    return;
  }

  log.debug('render-loop', `=== updateInterpolation: ${units.length} юнитов, dt=${dt}ms ===`);
  
  for (const unit of units) {
    // Пропускаем мёртвым
    if (unit.status === UNIT_STATUS.DEAD) continue;
    if (!unit.movement) continue;
    
    const mv = unit.movement;
    
    // Пропускаем если юнит не движется (ждёт или стоит)
    if (unit.status !== UNIT_STATUS.MOVING) {
      // Не интерполируем — юнит стоит
      continue;
    }
    
    // Если нет цели — пропускаем
    if (mv.targetRenderX === null || mv.targetRenderY === null) continue;
    
    // Текущая позиция
    const currentX = unit.renderX || 0;
    const currentY = unit.renderY || 0;
    
    // Цель
    const targetX = mv.targetRenderX;
    const targetY = mv.targetRenderY;
    
    // Расстояние до цели
    const dx = targetX - currentX;
    const dy = targetY - currentY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    // Если уже близко к цели - считаем что достигли
    // Очищаем цель и ставим флаг — movement.js увидит и обработает след. шаг
    if (dist < 2) {
      mv.targetRenderX = null;
      mv.targetRenderY = null;
      mv.stepComplete = true;
      log.debug('render-loop', `Юнит ${unit.id} достиг цели, stepComplete=true`);
      continue;
    }
    
    // Вычисляем максимальное движение за этот кадр (как в bloggame!)
    const maxMove = interpolationSpeed * (dt / 1000);
    const moveDistance = Math.min(dist, maxMove);
    
    // Плавно двигаем к цели
    if (dist > 0) {
      unit.renderX += (dx / dist) * moveDistance;
      unit.renderY += (dy / dist) * moveDistance;
    }
    
    log.debug('render-loop', `Юнит ${unit.id}: (${Math.round(currentX)},${Math.round(currentY)}) → (${Math.round(targetX)},${Math.round(targetY)}), move=${Math.round(moveDistance)}px`);
    
    // Обновляем анимацию по пройденному расстоянию (как в bloggame!)
    if (unit.animator && unit.animator.isLoaded()) {
      unit.animator.updateByDistance(moveDistance);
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
