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
import { initMapRenderer, renderMap, resizeMapCanvas } from './ui/map/index.js';
import { setWanderingConfig } from './systems/movement.js';

import { initTileMap, generateTiles } from './core/tile-map.js';
import { initCamera, handleArrowKey } from './core/camera.js';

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
  const [config, unitsData, events, resourceSpots] = await Promise.all([
    loadJSON('./data/config.json'),
    loadJSON('./data/units-data.json'),
    loadJSON('./events/events.json'),
    loadJSON('./data/resource-spots.json'),
  ]);
  return { config, unitsData, events, resourceSpots };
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
    }

    // Инициализировать камеру
    initCamera();

    // Горячие клавиши
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); loop.togglePause(); }
      if (e.code === 'KeyS')  loop.cycleSpeed();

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