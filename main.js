// main.js
// Точка входа. Две задачи: загрузить данные, запустить игру.
// Никакой игровой логики здесь.

import { initState, gameState } from './core/state.js';
import { GameLoop } from './core/loop.js';
import { setupErrorHandler } from './core/error-handler.js';
import { setLevel } from './utils/logger.js';
import { log } from './utils/logger.js';

import { loadScripts } from './events/scripts.js';
import { spawnStartingUnits } from './systems/units.js';
import { initResourceSpots, setGatheringConfig } from './systems/resources.js';
import { setUnitsData } from './core/unit-factory.js';
import { updateHUD } from './ui/hud/index.js';

import { initDatabase } from './database/sqlite-connector.js';
import { runMigrations } from './database/migrations.js';
import { seedDatabase } from './database/seed.js';
import { configRepo, unitClassesRepo, resourceSpotsRepo, gameEventsRepo } from './database/repositories/index.js';

// ── Загрузка данных из JSON (fallback) ─────────────────

async function loadJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Не удалось загрузить ${path}: ${response.status}`);
  return response.json();
}

async function loadJSONFallback(path) {
  try {
    return await loadJSON(path);
  } catch (err) {
    log.warn('main', `Не удалось загрузить ${path}: ${err.message}`);
    return null;
  }
}

async function loadAllJSONData() {
  const [config, unitsData, events, resourceSpots] = await Promise.all([
    loadJSON('./data/config.json'),
    loadJSONFallback('./data/units-data.json'),
    loadJSONFallback('./events/events.json'),
    loadJSONFallback('./data/resource-spots.json'),
  ]);
  return { config, unitsData, events, resourceSpots };
}

// ── Загрузка данных из SQLite ──────────────────────────

async function loadFromSQLite() {
  log.info('main', 'Загрузка данных из SQLite...');
  
  // Получить конфиг из БД
  const config = configRepo.getFullConfig();
  
  // Получить данные для unit-factory
  const unitClasses = unitClassesRepo.getAllClassesForFactory();
  
  // Получить события
  const events = gameEventsRepo.getAllForScripts();
  
  // Получить точки ресурсов (для инициализации state)
  const resourceSpots = { spots: resourceSpotsRepo.getAllForInit() };
  
  return {
    config,
    unitsData: { classes: unitClasses },
    events,
    resourceSpots
  };
}

// ── Старт ─────────────────────────────────────────────

async function main() {
  try {
    // Включить обработчик ошибок
    setupErrorHandler();
    
    log.info('main', 'Загружаю конфиги...');
    
    // Сначала пробуем загрузить JSON (для обратной совместимости и seed)
    const jsonData = await loadAllJSONData();
    
    // Инициализировать SQLite с схемой
    const schemaResponse = await fetch('./database/schema.sql');
    const schemaSql = await schemaResponse.text();
    await initDatabase(schemaSql);
    
    // Заполнить БД данными из JSON
    seedDatabase(jsonData);
    
    // Запустить миграции
    await runMigrations();
    
    // Загрузить данные уже из SQLite
    const data = await loadFromSQLite();
    
    // Настроить уровень логгирования
    setLevel(data.config.log_level || 'info');

    // Инициализировать gameState
    initState(data.config);
    log.info('main', 'gameState инициализирован');

    // Инициализация характеристик юнитов
    if (data.unitsData) {
      setUnitsData(data.unitsData);
    }

    // Спавн начальных юнитов
    spawnStartingUnits(gameState);

    // Первоначальное обновление HUD
    updateHUD(gameState, 1);

    // Инициализация системы ресурсов
    if (data.resourceSpots && data.resourceSpots.spots) {
      initResourceSpots(gameState, data.resourceSpots);
    }
    
    // Инициализация конфига gathering
    setGatheringConfig(data.config);

    // Загрузить нарративные скрипты
    if (data.events && data.events.length > 0) {
      loadScripts(data.events);
    } else {
      // Fallback на JSON
      loadScripts(jsonData.events || []);
    }

    // Запустить игровой цикл
    const loop = new GameLoop(data.config);
    loop.start();

    // Сделать loop доступным из консоли браузера при dev_mode
    if (data.config.dev_mode) {
      window.__game = { loop, getData: () => import('./core/state.js').then(m => m.gameState) };
      log.info('main', 'Dev mode: window.__game доступен в консоли');
    }

    // Горячие клавиши
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space') { e.preventDefault(); loop.togglePause(); }
      if (e.code === 'KeyS')  loop.cycleSpeed();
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
