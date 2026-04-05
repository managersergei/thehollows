// ui/map/renderer.js
// Canvas-based рендеринг изометрической карты.
// Рисует тайлы с учётом видимости и тумана войны.

import { tileToScreen, getTileConfig, isTileVisible, isTileInFog, getMapGrid } from '../../core/tile-map.js';
import { log } from '../../utils/logger.js';
import { gameState } from '../../core/state.js';
import { UNIT_STATUS } from '../../utils/constants.js';

let canvas = null;
let ctx = null;
let tileImage = null;
let unitImage = null;
let treeImage = null;
let isInitialized = false;
let showMapGridDebug = false;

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

  // Загрузить спрайт дерева
  try {
    treeImage = new Image();
    treeImage.src = 'assets/images/resources/wood/tree.png';
    
    await new Promise((resolve, reject) => {
      treeImage.onload = resolve;
      treeImage.onerror = () => reject(new Error('Не удалось загрузить спрайт дерева'));
    });
    
    log.info('map-renderer', 'Спрайт дерева загружен');
  } catch (err) {
    log.warn('map-renderer', `Спрайт дерева не загружен: ${err.message}`);
    treeImage = null;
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
    
    // DEBUG: показать координаты тайла по центру
    if (showMapGridDebug) {
      ctx.fillStyle = '#ffffff';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${tile.x},${tile.y}`, drawX + config.tile.width/2, drawY + config.tile.height/2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
  }

  // Отрисовка деревьев (после тайлов, перед юнитами — изометрическая глубина)
  // Ромбы рисуются Внутри renderTrees вместе с деревьями для точного совпадения координат
  renderTrees(mapOffsetX, mapOffsetY, config);
  
  // Отрисовка юнитов
  renderUnits(mapOffsetX, mapOffsetY, config);
  
  // renderMapGridDebug теперь не нужен - ромбы рисуются внутри renderTrees
}

/**
 * Отрисовка деревьев и индикаторов заблокированных тайлов
 * Простая логика: дерево на (x,y) → ромб на (x,y)
 * @param {number} mapOffsetX — смещение карты по X
 * @param {number} mapOffsetY — смещение карты по Y
 * @param {Object} config — конфигурация карты
 */
function renderTrees(mapOffsetX, mapOffsetY, config) {
  const trees = gameState.trees;
  if (!trees || trees.length === 0) return;
  
  // DEBUG: показываем координаты для диагностики
  if (showMapGridDebug) {
    console.log('=== renderTrees ===');
    for (let i = 0; i < Math.min(3, trees.length); i++) {
      const t = trees[i];
      console.log(`Дерево ${t.id}: tile=(${t.x},${t.y})`);
    }
  }
  
  // Для изометрической сортировки (depth sorting)
  // Сортируем только для правильного порядка отрисовки - не меняет координаты!
  const sortedTrees = [...trees].sort((a, b) => (a.x + a.y) - (b.x + b.y));
  
  // Рисуем деревья и ромбы - координаты используются напрямую без изменений
  for (const tree of sortedTrees) {
    // Координаты берём ровно такими, какие есть в state.trees
    const tileX = tree.x;
    const tileY = tree.y;
    
    // Преобразуем в экранные координаты для отрисовки
    const { screenX, screenY } = tileToScreen(tileX, tileY);
    const drawX = screenX + mapOffsetX;
    const drawY = screenY + mapOffsetY;
    
    // DEBUG: показываем координаты для сверки
    if (showMapGridDebug) {
      console.log(`[${tree.id}] tile=(${tileX},${tileY}) → draw=(${drawX.toFixed(0)},${drawY.toFixed(0)})`);
    }
    
    // Пропускаем если вне canvas
    if (drawX < -64 || drawX > canvas.width + 64 || drawY < -64 || drawY > canvas.height + 64) continue;
    
    // Рисуем красный ромб - индикатор заблокированного тайла
    if (showMapGridDebug) {
      const tileW = config.tile.width;
      const tileH = config.tile.height;
      
      ctx.fillStyle = '#ff0000';
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(drawX, drawY - tileH/2);
      ctx.lineTo(drawX + tileW/2, drawY);
      ctx.lineTo(drawX, drawY + tileH/2);
      ctx.lineTo(drawX - tileW/2, drawY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1.0;
      
      // Координаты тайла под ромбом
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`(${tileX},${tileY})`, drawX, drawY);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    
    // Рисуем дерево
    if (treeImage) {
      ctx.drawImage(treeImage, drawX, drawY - config.tile.height / 2);
    } else {
      ctx.fillStyle = '#228b22';
      ctx.fillRect(drawX, drawY - 32, 32, 32);
    }
  }
}

/**
 * Отрисовка юнитов на карте
 * @param {number} mapOffsetX — смещение карты по X
 * @param {number} mapOffsetY — смещение карты по Y
 * @param {Object} config — конфигурация карты
 */
function renderUnits(mapOffsetX, mapOffsetY, config) {
  const units = gameState.units;
  if (!units || units.length === 0) return;

  // Сортируем юнитов по глубине (изометрический порядок)
  const sortedUnits = [...units].sort((a, b) => {
    return (a.x + a.y) - (b.x + b.y);
  });

  // Отрисовываем живых юнитов
  let drawnUnits = 0;
  for (const unit of sortedUnits) {
    // Пропускаем мёртвых юнитов
    if (unit.status === UNIT_STATUS.DEAD) continue;

    // Пропускаем юнитов без координат
    if (unit.x === undefined || unit.y === undefined) continue;

    let screenX, screenY;
    
    // Используем пиксельные координаты если юнит в движении
    if (unit.renderX !== undefined && unit.renderY !== undefined && (unit.renderX !== 0 || unit.renderY !== 0)) {
      screenX = unit.renderX;
      screenY = unit.renderY;
    } else {
      const pos = tileToScreen(unit.x, unit.y);
      screenX = pos.screenX;
      screenY = pos.screenY;
    }
    
    const drawX = screenX + mapOffsetX;
    const drawY = screenY + mapOffsetY;

    // Проверяем что юнит в пределах canvas
    const inBounds = drawX > -64 && drawX < canvas.width + 64 && drawY > -64 && drawY < canvas.height + 64;

    if (!inBounds) continue;

    // Рисуем юнита с аниматором если доступен
    if (unit.animator && unit.animator.isLoaded()) {
      const facing = unit.facing || 1;
      const spriteWidth = config.tile?.width || 64;
      const spriteHeight = config.tile?.height || 64;
      
      unit.animator.draw(ctx, drawX - spriteWidth / 2, drawY - spriteHeight, {
        scaleX: facing,
        width: spriteWidth,
        height: spriteHeight
      });
      drawnUnits++;
    } else if (unitImage) {
      ctx.drawImage(unitImage, drawX, drawY);
      drawnUnits++;
    } else {
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath();
      ctx.arc(drawX + 16, drawY + 16, 8, 0, Math.PI * 2);
      ctx.fill();
      drawnUnits++;
    }
  }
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

// ═══════════════════════════════════════════════════════════════════
// DEBUG: Визуализация MAP_GRID (клавиша G)
// ═══════════════════════════════════════════════════════════════════

/**
 * Переключить режим отладки MAP_GRID
 */
export function toggleMapGridDebug() {
  showMapGridDebug = !showMapGridDebug;
  log.info('map-renderer', `MAP_GRID debug: ${showMapGridDebug ? 'ON' : 'OFF'}`);
}
