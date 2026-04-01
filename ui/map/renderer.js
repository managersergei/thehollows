// ui/map/renderer.js
// Canvas-based рендеринг изометрической карты.
// Рисует тайлы с учётом видимости и тумана войны.

import { tileToScreen, getTileConfig, isTileVisible, isTileInFog } from '../../core/tile-map.js';
import { log } from '../../utils/logger.js';
import { gameState } from '../../core/state.js';
import { UNIT_STATUS } from '../../utils/constants.js';

let canvas = null;
let ctx = null;
let tileImage = null;
let unitImage = null;
let isInitialized = false;

/**
 * Инициализировать рендерер карты
 * @param {string} canvasId — ID canvas элемента
 * @param {Object} mapConfig — конфигурация карты
 * @returns {Promise<boolean>} true если инициализация успешна
 */
export async function initMapRenderer(canvasId, mapConfig) {
  canvas = document.getElementById(canvasId);
  if (!canvas) {
    log.error('map-renderer', `Canvas с ID "${canvasId}" не найден`);
    return false;
  }

  ctx = canvas.getContext('2d');
  if (!ctx) {
    log.error('map-renderer', 'Не удалось получить 2d context');
    return false;
  }

  // Загрузить изображение тайла
  const config = getTileConfig();
  if (!config || !config.tile) {
    log.error('map-renderer', 'Конфигурация карты не загружена');
    return false;
  }

  try {
    tileImage = new Image();
    tileImage.src = config.tile.asset;
    
    await new Promise((resolve, reject) => {
      tileImage.onload = resolve;
      tileImage.onerror = () => reject(new Error('Не удалось загрузить изображение тайла'));
    });
    
    log.info('map-renderer', `Тайл загружен: ${config.tile.asset}`);
  } catch (err) {
    log.error('map-renderer', `Ошибка загрузки тайла: ${err.message}`);
    // Продолжаем без изображения — будем рисовать цветные квадраты
    tileImage = null;
  }

  // Загрузить спрайт юнита (fallback для юнитов без аниматора)
  try {
    unitImage = new Image();
    unitImage.src = 'assets/images/units/villager.png';
    
    await new Promise((resolve, reject) => {
      unitImage.onload = resolve;
      unitImage.onerror = () => reject(new Error('Не удалось загрузить спрайт юнита'));
    });
    
    log.info('map-renderer', 'Спрайт юнита загружен');
  } catch (err) {
    log.warn('map-renderer', `Спрайт юнита не загружен: ${err.message}`);
    unitImage = null;
  }

  isInitialized = true;
  return true;
}

/**
 * Проверить инициализирован ли рендерер
 * @returns {boolean}
 */
export function isMapRendererInitialized() {
  return isInitialized;
}

/**
 * Отрисовка карты
 * @param {Array} tiles — массив тайлов (опционально, по умолчанию из gameState)
 */
export function renderMap(tiles) {
  if (!isInitialized || !ctx) return;

  const config = getTileConfig();
  if (!config) return;

  // Использовать переданные тайлы или из gameState
  const mapTiles = tiles || gameState.tiles;
  if (!mapTiles || mapTiles.length === 0) return;

  // Очистить canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Получить центр карты для позиционирования
  const centerScreen = tileToScreen(config.map.centerX, config.map.centerY);

  // Получить смещение камеры из gameState
  const cameraOffsetX = gameState.camera?.offsetX || 0;
  const cameraOffsetY = gameState.camera?.offsetY || 0;
  
  // Центрировать карту на canvas + учесть смещение камеры
  const mapOffsetX = (canvas.width / 2) - centerScreen.screenX + cameraOffsetX;
  const mapOffsetY = (canvas.height / 2) - centerScreen.screenY + cameraOffsetY;

  // Сортируем тайлы для правильного порядка отрисовки (изометрический depth sorting)
  // Отрисовываем от дальних к ближним: от (0,0) к центру
  const sortedTiles = [...mapTiles].sort((a, b) => {
    // Сортировка по сумме координат ( distance from origin in iso space )
    return (a.x + a.y) - (b.x + b.y);
  });

  // Рисуем только видимые тайлы
  for (const tile of sortedTiles) {
    // Пропускать тайлы за пределами видимости
    if (!tile.visible && !tile.inFog) continue;

    const { screenX, screenY } = tileToScreen(tile.x, tile.y);
    
    const drawX = screenX + mapOffsetX;
    const drawY = screenY + mapOffsetY;

    // Пропускать тайлы вне canvas
    if (drawX < -config.tile.width || drawX > canvas.width ||
        drawY < -config.tile.height || drawY > canvas.height) {
      continue;
    }

    // Рисовать тайл
    if (tileImage) {
      ctx.drawImage(tileImage, drawX, drawY);
    } else {
      // Fallback: цветной квадрат если нет изображения
      ctx.fillStyle = tile.inFog ? '#2a2a2a' : '#4a7c59';
      ctx.fillRect(drawX, drawY, config.tile.width, config.tile.height);
    }

    // Наложить туман войны если нужно
    if (tile.inFog) {
      ctx.fillStyle = config.fog.color || '#1a1a1a';
      ctx.globalAlpha = config.fog.fogAlpha || 0.85;
      ctx.fillRect(drawX, drawY, config.tile.width, config.tile.height);
      ctx.globalAlpha = 1.0;
    }
  }

  // Отрисовка юнитов
  renderUnits(mapOffsetX, mapOffsetY, config);
}

/**
 * Отрисовка юнитов на карте
 * @param {number} mapOffsetX — смещение карты по X
 * @param {number} mapOffsetY — смещение карты по Y
 * @param {Object} config — конфигурация карты
 */
function renderUnits(mapOffsetX, mapOffsetY, config) {
  const units = gameState.units;
  if (!units || units.length === 0) {
    log.debug('renderer', 'Нет юнитов для отрисовки');
    return;
  }

  log.debug('renderer', `=== renderUnits: ${units.length} юнитов, mapOffsetX=${mapOffsetX}, mapOffsetY=${mapOffsetY}, canvas=${canvas?.width}x${canvas?.height} ===`);
  log.info('renderer', `Юниты: ${units.map(u => `${u.id}(x=${u.x},y=${u.y},rX=${Math.round(u.renderX||0)},rY=${Math.round(u.renderY||0)})`).join(', ')}`);

  // Сортируем юнитов по глубине (изометрический порядок)
  const sortedUnits = [...units].sort((a, b) => {
    return (a.x + a.y) - (b.x + b.y);
  });

  // Отрисовываем живых юнитов
  let drawnUnits = 0;
  for (const unit of sortedUnits) {
    // Пропускаем мёртвых юнитов
    if (unit.status === UNIT_STATUS.DEAD) {
      log.debug('renderer', `Юнит ${unit.id} пропущен: DEAD`);
      continue;
    }

    // Пропускаем юнитов без координат (на всякий случай)
    if (unit.x === undefined || unit.y === undefined) {
      log.debug('renderer', `Юнит ${unit.id} пропущен: нет координат`);
      continue;
    }

    let screenX, screenY;
    
    // Используем пиксельные координаты если юнит в движении (movement.js)
    // ВАЖНО: если renderX/Y равны 0 — пересчитываем из tile координат
    // Это защита от случая когда юнит стоит и цель не установлена
    if (unit.renderX !== undefined && unit.renderY !== undefined && (unit.renderX !== 0 || unit.renderY !== 0)) {
      screenX = unit.renderX;
      screenY = unit.renderY;
    } else {
      // Вычисляем из тайловых координат
      const pos = tileToScreen(unit.x, unit.y);
      screenX = pos.screenX;
      screenY = pos.screenY;
      // Обновляем renderX/Y для следующего кадра
      unit.renderX = screenX;
      unit.renderY = screenY;
    }
    
    const drawX = screenX + mapOffsetX;
    const drawY = screenY + mapOffsetY;

    // Проверяем что юнит в пределах canvas
    const inBounds = drawX > -64 && drawX < canvas.width + 64 && drawY > -64 && drawY < canvas.height + 64;
    log.debug('renderer', `Юнит ${unit.id}: tile=(${unit.x},${unit.y}), screen=(${Math.round(screenX)},${Math.round(screenY)}), draw=(${Math.round(drawX)},${Math.round(drawY)}), inBounds=${inBounds}, animator=${!!unit.animator}, loaded=${unit.animator?.isLoaded()}`);

    if (!inBounds) {
      log.debug('renderer', `Юнит ${unit.id} вне canvas, пропускаю`);
      continue;
    }

    // Рисуем юнита с аниматором если доступен
    if (unit.animator && unit.animator.isLoaded()) {
      // Используем SpriteAnimator для анимации
      const facing = unit.facing || 1;
      // Размер спрайта по умолчанию 64x64 (можно настроить в аниматоре)
      const spriteWidth = config.tile?.width || 64;
      const spriteHeight = config.tile?.height || 64;
      
      unit.animator.draw(ctx, drawX - spriteWidth / 2, drawY - spriteHeight, {
        scaleX: facing,
        width: spriteWidth,
        height: spriteHeight
      });
      drawnUnits++;
    } else if (unitImage) {
      // Fallback: рисуем статичный спрайт если аниматор недоступен
      ctx.drawImage(unitImage, drawX, drawY);
      drawnUnits++;
    } else {
      // Fallback: цветной круг если нет спрайта
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.arc(drawX + 16, drawY + 16, 8, 0, Math.PI * 2);
      ctx.fill();
      drawnUnits++;
    }
  }
  log.info('renderer', `=== renderUnits: нарисовано ${drawnUnits} юнитов ===`);
}

/**
 * Обновить размер canvas под viewport
 * @param {number} width — новая ширина
 * @param {number} height — новая высота
 */
export function resizeMapCanvas(width, height) {
  if (canvas) {
    canvas.width = width;
    canvas.height = height;
    log.debug('map-renderer', `Canvas resize: ${width}x${height}`);
  }
}

/**
 * Получить canvas элемент
 * @returns {HTMLCanvasElement|null}
 */
export function getMapCanvas() {
  return canvas;
}