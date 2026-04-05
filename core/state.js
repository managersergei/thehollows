// core/state.js
// Единственный источник правды об игровом мире.
// Все системы читают и пишут только сюда.
// UI только читает — никогда не пишет.

import { UNIT_STATUS, UNIT_AGE, UNIT_CLASS, UNIT_SEX, BUILDING_STATUS, SPOT_STATUS } from '../utils/constants.js';

// Создаёт чистое начальное состояние игры.
// Принимает загруженный config.json.
export function createInitialState(config) {
  const s = config.start;
  const stor = config.storage_defaults;

  return {
    // ── Мета ─────────────────────────────────────────────
    tick:        0,
    gameOver:   false,
    dirty:      true,    // true = рендерер должен перерисовать
    nextUnitId:  0,     // счётчик для генерации ID юнитов

    // ── Игровое время ────────────────────────────────────
    time: {
      day:    0,
      hour:   6,
      minute: 0,
    },

    // ── Ресурсы ──────────────────────────────────────────
    resources: {
      food:  { amount: s.food,  max: stor.food  },
      water: { amount: s.water, max: stor.water },
      wood:  { amount: s.wood,  max: stor.wood  },
      ore:   { amount: s.ore,   max: stor.ore   },
      coal:  { amount: s.coal,  max: stor.coal  },
    },

    // ── Точки ресурсов ────────────────────────────────────
    // Заполняется из data/resource-spots.json при старте
    resourceSpots: [],

    // ── Юниты ────────────────────────────────────────────
    // Заполняется в systems/units.js при старте через spawnStartingUnits()
    units: [],

    // ── Здания ───────────────────────────────────────────
    buildings: [],

    // Очередь строительства: [{ type, position, ticksLeft, buildersIds[] }]
    buildQueue: [],

    // ── Деревья ──────────────────────────────────────────
    // Статические объекты на карте [{ id, x, y }]
    trees: [],

    // ── Карта (тайлы) ────────────────────────────────────
    // Генерируется при инициализации в initMap()
    tiles: [],

    // Параметры карты (загружаются из data/map.json)
    mapConfig: null,

    // ── Камера ────────────────────────────────────────────
    // Смещение камеры для навигации по карте стрелками
    camera: {
      offsetX: 0,
      offsetY: 0,
    },

    // ── Население ────────────────────────────────────────
    // Пары: [{ id, maleId, femaleId, buildingId, ticksTogether, birthChance }]
    pairs: [],

    // ── Волны зомби ──────────────────────────────────────
    waves: {
      number:       0,
      nextWaveIn:   config.waves.first_wave_min_ticks,
      active:       [],   // текущие живые зомби на карте
      history:      [],   // лог прошедших волн (для статистики)
    },

    // ── Счастье ──────────────────────────────────────────
    happiness: s.happiness,

    // Активные события счастья: [{ id, value, ticksLeft, description }]
    happinessEvents: [],

    // ── Технологии ───────────────────────────────────────
    // { [techId]: { status: 'researched' | 'researching', ticksLeft } }
    tech: {},

    // ── Законы ───────────────────────────────────────────
    // { autoPatrol: false, extendedWorkday: false, ... }
    laws: {
      autoPatrol:      false,
      extendedWorkday: false,
    },

    // ── Лидер ────────────────────────────────────────────
    leader: {
      alive:           true,
      onMission:       false,
      missionTicksLeft: 0,
      currentLocation: null,
      hp:              config.leader.hp,
      maxHp:           config.leader.hp,
    },

    // ── Нарративные скрипты ──────────────────────────────
    // { [scriptId]: true } — скрипты которые уже выполнились
    scriptsCompleted: {},

    // ── Разблокировки интерфейса ─────────────────────────
    ui: {
      buildingPanelUnlocked:  false,
      techPanelUnlocked:      false,
      lawsPanelUnlocked:      false,
      careerPanelUnlocked:    false,
      worldMapUnlocked:       false,
    },
  };
}

// gameState — живёт здесь, экспортируется во все системы.
// Инициализируется в main.js после загрузки конфига.
// НАЧАЛЬНОЕ ЗНАЧЕНИЕ: {} (пустой объект) чтобы избежать ошибки "gameState is not defined"
// при импорте модуля до вызова initState()
export let gameState = {};

export function initState(config) {
  gameState = createInitialState(config);
}
