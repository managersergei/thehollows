// main.js
// Точка входа. Две задачи: загрузить данные, запустить игру.
// Никакой игровой логики здесь.

import { initState, gameState } from './core/state.js';
import { GameLoop }       from './core/loop.js';
import { validateAllData } from './core/validator.js';
import { setupErrorHandler } from './core/error-handler.js';
import { setLevel }       from './utils/logger.js';
import { log }            from './utils/logger.js';

import { loadScripts }     from './events/scripts.js';
import { spawnStartingUnits } from './systems/units.js';
import { initResourceSpots, setGatheringConfig } from './systems/resources.js';
import { setUnitsData } from './core/unit-factory.js';
import { updateHUD } from './ui/hud/index.js';

// ── Загрузка данных ────────────────────────────────────

async function loadJSON(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Не удалось загрузить ${path}: ${response.status}`);
  return response.json();
}

async function loadAllData() {
  const [config, unitsData, buildings, events, resourceSpots] = await Promise.all([
    loadJSON('./data/config.json'),
    loadJSON('./data/units-data.json').catch(() => null),
    loadJSON('./data/buildings.json').catch(() => null),
    loadJSON('./events/events.json').catch(() => null),
    loadJSON('./data/resource-spots.json').catch(() => null),
  ]);
  return { config, unitsData, buildings, events, resourceSpots };
}

// ── Старт ─────────────────────────────────────────────

async function main() {
  try {
    // Включить обработчик ошибок
    setupErrorHandler();
    
    log.info('main', 'Загружаю конфиги...');
    const data = await loadAllData();

    // Настроить уровень логгирования из конфига
    setLevel(data.config.log_level);

    // Проверить что всё загружено правильно
    validateAllData(data);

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
    if (data.resourceSpots) {
      initResourceSpots(gameState, data.resourceSpots);
    }
    if (data.config.gathering) {
      setGatheringConfig(data.config);
    }

    // Загрузить нарративные скрипты
    if (data.events) {
      loadScripts(data.events);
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
