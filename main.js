// main.js
// Точка входа. Две задачи: загрузить данные, запустить игру.
// Никакой игровой логики здесь.

import { initState, gameState } from './core/state.js';
import { GameLoop } from './core/loop.js';
import { setupErrorHandler } from './core/error-handler.js';
import { setLevel } from './utils/logger.js';
import { log } from './utils/logger.js';
import { startRenderLoop } from './core/render-loop.js';

import { loadScripts } from './events/scripts.js';
import { spawnStartingUnits, setAgingConfig } from './systems/units.js';
import { initResourceSpots, setGatheringConfig } from './systems/resources.js';
import { setUnitsData, initUnitAnimators } from './core/unit-factory.js';
import { updateHUD } from './ui/hud/index.js';
import { initMapRenderer, renderMap, resizeMapCanvas, toggleMapGridDebug } from './ui/map/index.js';
import { setWanderingConfig } from './systems/movement.js';

import { initTileMap, generateTiles, getTileConfig, buildMapGrid, isTileWalkable, getMapGrid, tileToScreen } from './core/tile-map.js';
import { initCamera, handleArrowKey } from './core/camera.js';
import { getOccupiedPositions } from './systems/movement.js';

import { initDatabase } from './database/db-connector.js';
import { seedDatabase } from './database/seed.js';
import { configRepo, unitClassesRepo, resourceSpotsRepo, gameEventsRepo } from './database/repositories/index.js';

// ── Загрузка данных из JSON ─────────────────────────────

async function loadJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Не удалось загрузить ${path}: ${response.status}`);
  return response.json();
}

async function loadAllJSONData() {
  const [unitsData, events, resourceSpots] = await Promise.all([
    loadJSON('./data/units-data.json'),
    loadJSON('./events/events.json'),
    loadJSON('./data/resource-spots.json'),
  ]);
  return { unitsData, events, resourceSpots };
}

// ── Загрузка данных из IndexedDB ───────────────────────

async function loadFromIndexedDB() {
  log.info('main', 'Загрузка данных из IndexedDB...');
  
  const [config, unitClasses, events, resourceSpotsList] = await Promise.all([
    configRepo.getFullConfig(),
    unitClassesRepo.getAllClassesForFactory(),
    gameEventsRepo.getAllForScripts(),
    resourceSpotsRepo.getAllForInit(),
  ]);
  
  return {
    config,
    unitsData: { classes: unitClasses },
    events,
    resourceSpots: { spots: resourceSpotsList }
  };
}

/**
 * Спавн деревьев на карте (15-25 штук в случайных местах)
 * @param {Object} state — gameState
 */
function spawnTrees(state) {
  const config = getTileConfig();
  if (!config || !config.map) {
    log.warn('main', 'Нет конфига карты для спавна деревьев');
    return;
  }
  
  const { centerX, centerY, visibleRadius } = config.map;
  const count = Math.floor(Math.random() * 11) + 15; // 15-25
  
  // Собрать занятые позиции (юниты + здания)
  const occupied = getOccupiedPositions(state);
  
  const trees = [];
  let attempts = 0;
  const maxAttempts = count * 20;
  
  while (trees.length < count && attempts < maxAttempts) {
    attempts++;
    
    // Рандомная позиция в пределах видимости
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * visibleRadius * 0.9;
    const x = Math.round(centerX + Math.cos(angle) * distance);
    const y = Math.round(centerY + Math.sin(angle) * distance);
    
    // Проверить в пределах карты
    if (x < 0 || x >= config.map.totalSize || y < 0 || y >= config.map.totalSize) continue;
    
    // Проверить не занято
    const key = `${x},${y}`;
    if (occupied.has(key)) continue;
    
    occupied.add(key);
    trees.push({ id: `tree_${trees.length + 1}`, x, y });
  }
  
  state.trees = trees;
  log.info('main', `Спавн ${trees.length} деревьев на карте`);
}

/**
 * Получить координаты всех деревьев напрямую из state
 * Простая функция - возвращает ровно то, что в state.trees без изменений
 * @param {Object} state — gameState
 * @returns {Array} массив {x, y}
 */
function getTreeCoordinates(state) {
  if (!state || !state.trees || state.trees.length === 0) {
    return [];
  }
  
  // Просто возвращаем координаты напрямую - без преобразований
  return state.trees.map(tree => ({ x: tree.x, y: tree.y }));
}

// ── Старт ─────────────────────────────────────────────

async function main() {
  try {
    // Включить обработчик ошибок
    setupErrorHandler();
    
    log.info('main', 'Загружаю конфиги...');
    
    // Загрузить JSON данные
    const jsonData = await loadAllJSONData();
    
    // Инициализировать IndexedDB
    await initDatabase();
    
    // Заполнить БД данными из JSON
    await seedDatabase(jsonData);
    
    // Загрузить данные уже из IndexedDB
    const data = await loadFromIndexedDB();
    
    // Настроить уровень логгирования
    setLevel(data.config.log_level || 'info');

    // Инициализировать gameState
    initState(data.config);
    log.info('main', 'gameState инициализирован');

    // Инициализация характеристик юнитов
    if (data.unitsData) {
      setUnitsData(data.unitsData);
    }

    // ── Инициализация карты (ДО спавна юнитов!) ─────────────────
    let mapConfig = null;
    try {
      mapConfig = await loadJSON('./data/map.json');
      
      // Инициализировать tile-map утилиты (нужно для позиционирования юнитов!)
      initTileMap(mapConfig);
      
      // Сохранить конфиг в gameState
      gameState.mapConfig = mapConfig;
      
      // Сгенерировать тайлы
      gameState.tiles = generateTiles();
      log.info('main', `Сгенерировано ${gameState.tiles.length} тайлов`);
      
      // Инициализировать рендерер карты
      const mapInitialized = await initMapRenderer('map-canvas', mapConfig);
      if (mapInitialized) {
        log.info('main', 'Рендерер карты инициализирован');
        
        // Установить размер canvas
        const container = document.getElementById('map-container');
        if (container) {
          resizeMapCanvas(container.clientWidth, container.clientHeight);
        }
        
        // Первоначальная отрисовка карты
        renderMap(gameState.tiles);
      }
    } catch (err) {
      log.error('main', `Ошибка инициализации карты: ${err.message}`);
    }

    // Спавн начальных юнитов (ПОСЛЕ initTileMap чтобы получить правильные координаты!)
    spawnStartingUnits(gameState);
    log.info('main', `После спавна: ${gameState.units.length} юнитов`);
    log.info('main', 'Юниты:', gameState.units.map(u => ({id: u.id, x: u.x, y: u.y, renderX: u.renderX, renderY: u.renderY})));

    // Спавн деревьев (ПОСЛЕ юнитов чтобы не спавнить на них!)
    spawnTrees(gameState);

    // Построить MAP_GRID после спавна деревьев - используем простые координаты напрямую
    // Получаем координаты деревьев напрямую и передаём в buildMapGrid
    const treeCoords = getTreeCoordinates(gameState);
    buildMapGrid(treeCoords, gameState.buildings, gameState.units);
    log.info('main', 'MAP_GRID построен для системы движения');
    
    // DEBUG: Вывести диагностику
    const config = getTileConfig();
    console.log('=== DEBUG DIAGNOSTIC ===');
    
    // Точные координаты первого дерева
    if (gameState.trees.length > 0 && config) {
      const tree = gameState.trees[0];
      const tileW = config.tile.width;
      const tileH = config.tile.height;
      
      const { screenX, screenY } = tileToScreen(tree.x, tree.y);
      const centerScreen = tileToScreen(config.map.centerX, config.map.centerY);
      const mapOffsetX = (800 / 2) - centerScreen.screenX; // типичный canvas width
      const mapOffsetY = (600 / 2) - centerScreen.screenY;
      
      console.log(`Дерево ${tree.id} (первое):`);
      console.log(`  Тайл: (${tree.x}, ${tree.y})`);
      console.log(`  tileToScreen: (${screenX}, ${screenY})`);
      console.log(`  mapOffset: (${mapOffsetX.toFixed(0)}, ${mapOffsetY.toFixed(0)})`);
      console.log(`  Итоговые: (${(screenX + mapOffsetX).toFixed(0)}, ${(screenY + mapOffsetY).toFixed(0)})`);
      console.log(`  Со смещением дерева: Y - ${tileH} = ${(screenY + mapOffsetY - tileH).toFixed(0)}`);
    }
    
    console.log('MAP_GRID для первых 3 деревьев:');
    const grid = getMapGrid();
    for (const tree of gameState.trees.slice(0, 3)) {
      const value = grid?.[tree.y]?.[tree.x];
      console.log(`  ${tree.id}: (${tree.x}, ${tree.y}) → MAP_GRID=${value}`);
    }
    console.log('=========================');

    // Инициализировать аниматоры для юнитов (загрузка спрайтов)
    await initUnitAnimators(gameState.units);
    log.info('main', `После initUnitAnimators: ${gameState.units.length} юнитов`);
    log.info('main', 'Аниматоры:', gameState.units.map(u => ({id: u.id, animator: !!u.animator, loaded: u.animator?.isLoaded()})));

    // Перерисовать карту с юнитами
    renderMap(gameState.tiles);

    // Инициализация системы ресурсов (ДО скриптов!)
    if (data.resourceSpots && data.resourceSpots.spots) {
      initResourceSpots(gameState, data.resourceSpots);
    }
    
    // Инициализация конфига gathering (ДО скриптов!)
    setGatheringConfig(data.config);
    
    // Инициализация конфига старения
    setAgingConfig(data.config.aging || {});
    
    // Инициализация конфига брождения
    setWanderingConfig(data.config.wandering || {});

    // Загрузить нарративные скрипты (ПОСЛЕ инициализации ресурсов!)
    if (data.events && data.events.length > 0) {
      loadScripts(data.events);
    } else {
      loadScripts(jsonData.events || []);
    }

    // Первоначальное обновление HUD
    updateHUD(gameState, 1);

    // Запустить игровой цикл
    const loop = new GameLoop(data.config);
    loop.start();

    // Запустить рендер-луп на requestAnimationFrame для плавной анимации
    startRenderLoop();

    // Сделать loop доступным из консоли браузера при dev_mode
    if (data.config.dev_mode) {
      window.__game = { loop, getData: () => import('./core/state.js').then(m => m.gameState) };
      log.info('main', 'Dev mode: window.__game доступен в консоли');
      log.info('main', '💡 DEBUG: Нажмите G для отображения MAP_GRID (зелёный = проходимо, красный = заблокировано)');
    }

    // Инициализировать камеру
    initCamera();

    // Горячие клавиши
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); loop.togglePause(); }
      if (e.code === 'KeyS')  loop.cycleSpeed();

      // DEBUG: Переключить отображение MAP_GRID
      if (e.code === 'KeyG') {
        toggleMapGridDebug();
        renderMap(gameState.tiles);
      }

      // Навигация по карте стрелками
      if (e.code === 'ArrowUp')    { e.preventDefault(); handleArrowKey('up'); }
      if (e.code === 'ArrowDown')  { e.preventDefault(); handleArrowKey('down'); }
      if (e.code === 'ArrowLeft')  { e.preventDefault(); handleArrowKey('left'); }
      if (e.code === 'ArrowRight') { e.preventDefault(); handleArrowKey('right'); }
    });

  } catch (err) {
    log.error('main', err.message);
    console.error(err);
    // Показать ошибку пользователю
    document.body.innerHTML = `
      <div style="padding:40px;font-family:monospace;color:#c00">
        <h2>Ошибка запуска</h2>
        <pre>${err.message}</pre>
      </div>
    `;
  }
}

main();