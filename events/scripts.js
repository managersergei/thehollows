// events/scripts.js
// Нарративные скрипты — однократные триггеры с условиями.
// Проверяются каждый тик. Выполнились → помечаются как done.
// Данные из data/events.json.
//
// Отличие от game-events.js:
//   game-events — многократные, между системами
//   scripts     — однократные, нарративные, по условию

import { log } from '../utils/logger.js';
import { gameEvents } from './game-events.js';
import { GAME_EVENT, UNIT_STATUS, UNIT_AGE, UNIT_CLASS } from '../utils/constants.js';
// НЕ импортируем spawnUnit — он требует gameState!
// Вместо этого функции принимают state как параметр

let _scripts     = [];   // загружается из data/events.json
let _gameState   = null; // передаётся при каждом тике

// Загрузить скрипты из JSON (вызывается из main.js)
export function loadScripts(eventsData) {
  _scripts = eventsData || [];
  log.info('scripts', `Загружено скриптов: ${_scripts.length}`);
}

// Вызывается из loop.js каждый тик
export function checkScripts(gameState) {
  _gameState = gameState;

  for (const script of _scripts) {
    if (gameState.scriptsCompleted[script.id]) continue;
    if (!script.active) continue;
    if (_checkCondition(script.condition)) {
      _executeAction(script);
      if (script.once !== false) {
        gameState.scriptsCompleted[script.id] = true;
        log.info('scripts', `Выполнен скрипт "${script.id}"`);
      }
    }
  }
}

// ── Проверка условий ──────────────────────────────────

function _checkCondition(condition) {
  if (!condition) return true;

  switch (condition.type) {

    // Ресурс достиг значения: { type: 'resource_gte', resource: 'wood', value: 15 }
    case 'resource_gte': {
      const res = _gameState.resources[condition.resource];
      return res && res.amount >= condition.value;
    }

    // Прошло N тиков: { type: 'tick_gte', value: 30 }
    case 'tick_gte':
      return _gameState.tick >= condition.value;

    // Построено здание: { type: 'building_exists', buildingType: 'admin_center' }
    case 'building_exists':
      return _gameState.buildings.some(
        b => b.type === condition.buildingType && b.status === 'complete'
      );

    // Количество юнитов: { type: 'unit_count_gte', value: 5 }
    case 'unit_count_gte':
      return _gameState.units.filter(u => u.status !== 'dead').length >= condition.value;

    default:
      log.warn('scripts', `Неизвестный тип условия: ${condition.type}`);
      return false;
  }
}

// ── Выполнение действий ───────────────────────────────

function _executeAction(script) {
  const action = script.action;
  if (!action) return;

  switch (action.type) {

    // Добавить юнита: { type: 'spawn_unit', unitClass: 'engineer' }
    case 'spawn_unit':
      _gameState.dirty = true;
      // Создаём юнита напрямую, без импорта spawnUnit (чтобы избежать циклической зависимости)
      // spawnUnit требует state как параметр
      _spawnUnitDirect(action.unitClass);
      log.info('scripts', `Запрошен спавн юнита: ${action.unitClass}`);
      break;

    // Разблокировать UI: { type: 'unlock_ui', panel: 'buildingPanelUnlocked' }
    case 'unlock_ui':
      if (action.panel in _gameState.ui) {
        _gameState.ui[action.panel] = true;
        _gameState.dirty = true;
        log.info('scripts', `UI разблокирован: ${action.panel}`);
      }
      break;

    // Показать сообщение: { type: 'show_message', text: '...' }
    case 'show_message':
      _gameState._pendingMessages = _gameState._pendingMessages || [];
      _gameState._pendingMessages.push(action.text);
      _gameState.dirty = true;
      break;

    // Изменить счастье: { type: 'happiness_change', value: 15, description: '...' }
    case 'happiness_change':
      _gameState.happinessEvents.push({
        id:          `script_${script.id}`,
        value:       action.value,
        ticksLeft:   action.duration || 1,
        description: action.description || script.id,
      });
      break;

    default:
      log.warn('scripts', `Неизвестный тип действия: ${action.type}`);
  }
}

// ── Вспомогательная функция для спавна юнита ───────────
// Создаёт юнита напрямую без импорта systems/units.js (чтобы избежать ошибки gameState is not defined)
function _spawnUnitDirect(unitClass = 'worker') {
  // Определяем класс (используем импортированные константы)
  let cls = UNIT_CLASS.WORKER;
  if (unitClass === 'soldier') cls = UNIT_CLASS.SOLDIER;
  else if (unitClass === 'engineer') cls = UNIT_CLASS.ENGINEER;
  else if (unitClass === 'hunter') cls = UNIT_CLASS.HUNTER;
  else if (unitClass === 'farmer') cls = UNIT_CLASS.FARMER;
  
  // Случайный пол
  const sex = Math.random() < 0.5 ? 'male' : 'female';
  
  // Генерируем ID
  _gameState.nextUnitId++;
  const unitId = `unit_${String(_gameState.nextUnitId).padStart(3, '0')}`;
  
  // Создаём юнита
  const unit = {
    id: unitId,
    class: cls,
    sex: sex,
    age: UNIT_AGE.ADULT,
    status: UNIT_STATUS.IDLE,
    task: null,
    hp: 100,
    maxHp: 100,
    buildingId: null,
    gathering: { spotId: null, rate: 1 },
  };
  
  _gameState.units.push(unit);
  gameEvents.emit('unit_born', { unitId: unit.id, class: unit.class });
  
  log.info('scripts', `Спавн юнита ${unit.id} (класс: ${unit.class})`);
}
