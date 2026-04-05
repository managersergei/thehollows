// ui/map/index.js
// Точка входа для модуля карты.
// ui/ только читает gameState — никогда не пишет.

export { initMapRenderer, renderMap, resizeMapCanvas, getMapCanvas, isMapRendererInitialized, toggleMapGridDebug } from './renderer.js';
