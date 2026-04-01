// core/loop.js
// Игровой цикл. Вызывает системы в строгом порядке каждый тик.
// Знает о clock, state и input-queue.
// Не знает о конкретной логике систем — только вызывает их.

import { GameClock }   from './clock.js';
import { gameState }   from './state.js';
import { inputQueue }  from './input-queue.js';
import { updateGameTime } from './time-manager.js';
import { save }       from '../utils/save.js';
import { setTick }     from '../utils/logger.js';
import { log }         from '../utils/logger.js';

// Системы подключаются по мере их создания (фазы 1–6).
// Сейчас — заглушки. Раскомментируй по мере разработки.

import { updateResources }     from '../systems/resources.js';
import { updateUnits }         from '../systems/units.js';
import { updateTraining }      from '../systems/training.js';
import { updateMovement }      from '../systems/movement.js';
// import { updateBuildings }     from '../systems/buildings.js';
// import { updatePopulation }    from '../systems/population.js';
// import { updateWaves }         from '../systems/waves.js';
// import { updateHappiness }     from '../systems/happiness.js';
// import { updateLaws }          from '../systems/laws.js';
import { checkScripts }        from '../events/scripts.js';
// import { render }              from '../ui/renderer.js';
import { updateHUD }            from '../ui/hud/index.js';
import { renderMap }            from '../ui/map/renderer.js';

export class GameLoop {
  constructor(config) {
    this.clock    = new GameClock(config);
    this._timer   = null;
    this._running = false;
    this._autoSaveTicks = config.auto_save_ticks || 300;
    this._speed   = 1;
  }

  // ── Запуск / остановка ────────────────────────────────

  start() {
    if (this._running) return;
    this._running = true;
    this.clock.resume();
    this._schedule();
    log.info('loop', 'Игровой цикл запущен');
  }

  stop() {
    if (this._timer) clearTimeout(this._timer);
    this._running = false;
    this.clock.pause();
    log.info('loop', 'Игровой цикл остановлен');
  }

  pause() {
    this.clock.pause();
    if (this._timer) clearTimeout(this._timer);
    log.info('loop', 'Пауза');
  }

  resume() {
    this.clock.resume();
    this._schedule();
    log.info('loop', 'Продолжение');
  }

  togglePause() {
    if (this.clock.paused) this.resume();
    else this.pause();
  }

  cycleSpeed() {
    const speed = this.clock.cycleSpeed();
    log.info('loop', `Скорость: x${speed}`);
    // Перепланировать с новым интервалом
    if (!this.clock.paused && this._running) {
      if (this._timer) clearTimeout(this._timer);
      this._schedule();
    }
    return speed;
  }

  // ── Тик ───────────────────────────────────────────────

  _tick() {
    if (gameState.gameOver) {
      this.stop();
      return;
    }

    const deltaMs = this.clock.deltaMs;
    this.clock.markTick();

    gameState.tick++;
    setTick(gameState.tick);

    // Обновить игровое время: 1 тик = 1 минута
    updateGameTime(gameState);

    // ── Порядок систем (строго!) ──────────────────────
    // 1. Действия игрока — применяются первыми, атомарно
    const actions = inputQueue.flush();
    if (actions.length > 0) {
      this._applyActions(actions);
    }

    // 2–8. Системы раскомментируются по мере создания:
    updateResources(gameState, deltaMs);
    updateUnits(gameState, deltaMs);
    updateTraining(gameState, deltaMs);
    updateMovement(gameState, deltaMs);
    // updateBuildings(gameState, deltaMs);
    // updatePopulation(gameState, deltaMs);
    // updateWaves(gameState, deltaMs);
    // updateHappiness(gameState, deltaMs);
    checkScripts(gameState);

    // 9. Обновление HUD — время меняется каждый тик
    updateHUD(gameState, this.clock.speedMultiplier);
    
    // 10. Отрисовка карты после обновления позиций юнитов
    renderMap();

    // Временный вывод в консоль пока нет renderer
    if (gameState.tick % 10 === 0) {
      log.debug('loop', `тик ${gameState.tick} | food: ${gameState.resources.food.amount}`);
    }

    // Auto-save каждые N тиков
    if (gameState.tick % this._autoSaveTicks === 0) {
      save(gameState);
      log.info('auto-save', `Сохранено на тике ${gameState.tick}`);
    }
  }

  // Применяет действия из input-queue к gameState.
  // Когда появятся системы — делегировать туда по типу action.
  _applyActions(actions) {
    for (const action of actions) {
      log.debug('loop', `Применяю action: ${action.type}`);
      // switch (action.type) {
      //   case ACTION.ASSIGN_TASK:    handleAssignTask(action); break;
      //   case ACTION.START_BUILDING: handleStartBuilding(action); break;
      //   ...
      // }
    }
  }

  // ── Планирование следующего тика ──────────────────────

  _schedule() {
    const interval = this.clock.tickRateMs;
    console.log(`[loop] Планирую тик через ${interval}ms (tickRate=${this.clock._tickRateMs}, speed=${this.clock.speedMultiplier})`);
    this._timer = setTimeout(() => {
      if (!this._running || this.clock.paused) return;
      this._tick();
      this._schedule();
    }, interval);
  }
}
