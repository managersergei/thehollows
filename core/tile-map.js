// core/tile-map.js
// Утилиты для работы с изометрической сеткой.
// Преобразование координат: tile (grid) <-> screen (iso).

// Параметры тайла (загружаются из map.json)
let config = null;

/**
 * Инициализировать конфигурацию карты
 * @param {Object} mapConfig — параметры из data/map.json
 */
export function initTileMap(mapConfig) {
  config = mapConfig;
}

/**
 * Получить конфигурацию
 * @returns {Object} Текущая конфигурация карты
 */
export function getTileConfig() {
  return config;
}

/**
 * Преобразовать изометрические координаты в экранные
 * Изометрическая проекция: x_iso = (x - y) * width/2, y_iso = (x + y) * height/2
 * @param {number} x — координата X на сетке
 * @param {number} y — координата Y на сетке
 * @returns {Object} { screenX, screenY }
 */
export function tileToScreen(x, y) {
  if (!config) throw new Error('tile-map не инициализирован. Вызовите initTileMap()');

  const tileW = config.tile.width;
  const tileH = config.tile.height;

  const screenX = (x - y) * (tileW / 2);
  const screenY = (x + y) * (tileH / 2);

  return { screenX, screenY };
}

/**
 * Преобразовать экранные координаты в изометрические
 * @param {number} screenX — X на экране
 * @param {number} screenY — Y на экране
 * @returns {Object} { x, y } — координаты на сетке
 */
export function screenToTile(screenX, screenY) {
  if (!config) throw new Error('tile-map не инициализирован. Вызовите initTileMap()');

  const tileW = config.tile.width;
  const tileH = config.tile.height;

  // Обратное преобразование
  const x = (screenX / (tileW / 2) + screenY / (tileH / 2)) / 2;
  const y = (screenY / (tileH / 2) - screenX / (tileW / 2)) / 2;

  return { x, y };
}

/**
 * Проверить находится ли тайл в пределах видимой зоны
 * @param {number} x — координата X
 * @param {number} y — координата Y
 * @returns {boolean} true если тайл видим
 */
export function isTileVisible(x, y) {
  if (!config) return false;

  const centerX = config.map.centerX;
  const centerY = config.map.centerY;
  const visibleRadius = config.map.visibleRadius;

  // Расстояние от центра (через евклидову метрику)
  const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));

  return distance <= visibleRadius;
}

/**
 * Проверить находится ли тайл в зоне тумана войны
 * @param {number} x — координата X
 * @param {number} y — координата Y
 * @returns {boolean} true если тайл в тумане
 */
export function isTileInFog(x, y) {
  if (!config) return true;

  const centerX = config.map.centerX;
  const centerY = config.map.centerY;
  const visibleRadius = config.map.visibleRadius;
  const fogRadius = config.map.fogRadius;

  const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));

  return distance > visibleRadius && distance <= visibleRadius + fogRadius;
}

/**
 * Получить центр карты в экранных координатах
 * @returns {Object} { screenX, screenY }
 */
export function getMapCenter() {
  if (!config) throw new Error('tile-map не инициализирован');

  const centerX = config.map.centerX;
  const centerY = config.map.centerY;

  return tileToScreen(centerX, centerY);
}

/**
 * Сгенерировать все тайлы карты
 * @returns {Array} Массив тайлов [{ x, y, type, visible }]
 */
export function generateTiles() {
  if (!config) throw new Error('tile-map не инициализирован');

  const tiles = [];
  const totalSize = config.map.totalSize;

  for (let x = 0; x < totalSize; x++) {
    for (let y = 0; y < totalSize; y++) {
      tiles.push({
        x,
        y,
        type: 'ground',
        visible: isTileVisible(x, y),
        inFog: isTileInFog(x, y)
      });
    }
  }

  return tiles;
}

/**
 * Получить размер canvas для отображения карты
 * @param {number} viewportWidth — ширина viewport
 * @param {number} viewportHeight — высота viewport
 * @returns {Object} { width, height }
 */
export function getCanvasSize(viewportWidth, viewportHeight) {
  if (!config) throw new Error('tile-map не инициализирован');

  const tileW = config.tile.width;
  const tileH = config.tile.height;
  const totalSize = config.map.totalSize;

  // Максимальный размер в экранных координатах
  const maxScreenX = (totalSize - 1 - 0) * (tileW / 2);
  const maxScreenY = (totalSize - 1 + 0) * (tileH / 2);

  return {
    width: maxScreenX + tileW,
    height: maxScreenY + tileH
  };
}
