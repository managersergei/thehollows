// systems/movement.js
// Управление перемещением юнитов: рандомное брождение, патфайндинг.
// Вызывается из loop.js после updateUnits().

import { UNIT_STATUS, UNIT_AGE } from '../utils/constants.js';
import { getTileConfig, tileToScreen, isTileWalkable } from '../core/tile-map.js';
import { log } from '../utils/logger.js';
import { randomBetween } from '../utils/math.js';

// Конфиг брождения (загружается из config-data.js → IndexedDB → configRepo)
let wanderingConfig = null;

// Дефолтные значения если конфиг не загружен
// Важно: speed должен быть 80 пикселей/сек для плавного движения как в bloggame
const DEFAULT_WANDERING_CONFIG = {
  enabled: true,
  minSteps: 3,
  maxSteps: 6,
  waitDurationMin: 2000,
  waitDurationMax: 4000,
  maxDistanceFromCenter: 10,
  speed: 80 // пикселей в секунду (как в bloggame)
};

/**
 * Установить конфиг брождения (вызывается из main.js)
 * @param {Object} config — данные из config.json.wandering
 */
export function setWanderingConfig(config) {
  // Если конфиг пустой — используем дефолты
  if (!config || Object.keys(config).length === 0) {
    wanderingConfig = DEFAULT_WANDERING_CONFIG;
    log.warn('movement', 'Конфиг wandering пустой, использую默认值');
  } else {
    wanderingConfig = config;
  }
  log.info('movement', 'Конфиг брождения загружен:', wanderingConfig);
}

/**
 * Проверить является ли тайл проходимым (использует MAP_GRID).
 * Единая точка проверки — MAP_GRID уже содержит информацию о деревьях и зданиях.
 * @param {number} x — координата X на сетке
 * @param {number} y — координата Y на сетке
 * @returns {boolean} true если тайл проходим
 */
export function isTileValid(x, y) {
  return isTileWalkable(x, y);
}

/**
 * Проверить равны ли два тайла
 * @param {Object} t1 — {x, y}
 * @param {Object} t2 — {x, y}
 * @returns {boolean}
 */
function tilesEqual(t1, t2) {
  return t1 && t2 && t1.x === t2.x && t1.y === t2.y;
}

/**
 * BFS: проверить существует ли путь между двумя тайлами
 * @param {Object} from — {x, y}
 * @param {Object} to — {x, y}
 * @returns {boolean}
 */
export function isPathPossible(from, to) {
  if (!isTileValid(from.x, from.y) || !isTileValid(to.x, to.y)) {
    return false;
  }
  
  if (from.x === to.x && from.y === to.y) {
    return true;
  }
  
  // BFS для проверки связности
  const visited = new Set();
  const queue = [from];
  visited.add(`${from.x},${from.y}`);
  
  while (queue.length > 0) {
    const current = queue.shift();
    
    // Проверяем 4 направления
    const neighbors = [
      { x: current.x - 1, y: current.y },
      { x: current.x + 1, y: current.y },
      { x: current.x, y: current.y - 1 },
      { x: current.x, y: current.y + 1 },
    ];
    
    for (const neighbor of neighbors) {
      const key = `${neighbor.x},${neighbor.y}`;
      
      if (neighbor.x === to.x && neighbor.y === to.y) {
        return true;
      }
      
      if (!visited.has(key) && isTileValid(neighbor.x, neighbor.y)) {
        visited.add(key);
        queue.push(neighbor);
      }
    }
  }
  
  return false;
}

/**
 * BFS: найти кратчайший путь между двумя тайлами
 * @param {Object} from — {x, y}
 * @param {Object} to — {x, y}
 * @returns {Array} массив точек пути [{x, y}, ...]
 */
export function findPath(from, to) {
  if (!isTileValid(from.x, from.y) || !isTileValid(to.x, to.y)) {
    return [];
  }
  
  if (from.x === to.x && from.y === to.y) {
    return [from];
  }
  
  const visited = new Set();
  const cameFrom = new Map();
  const queue = [from];
  visited.add(`${from.x},${from.y}`);
  
  while (queue.length > 0) {
    const current = queue.shift();
    
    if (current.x === to.x && current.y === to.y) {
      // Восстанавливаем путь
      const path = [];
      let curr = current;
      while (curr) {
        path.unshift({ x: curr.x, y: curr.y });
        const key = `${curr.x},${curr.y}`;
        curr = cameFrom.get(key);
      }
      return path;
    }
    
    const neighbors = [
      { x: current.x - 1, y: current.y },
      { x: current.x + 1, y: current.y },
      { x: current.x, y: current.y - 1 },
      { x: current.x, y: current.y + 1 },
    ];
    
    for (const neighbor of neighbors) {
      const key = `${neighbor.x},${neighbor.y}`;
      
      if (!visited.has(key) && isTileValid(neighbor.x, neighbor.y)) {
        visited.add(key);
        cameFrom.set(key, current);
        queue.push(neighbor);
      }
    }
  }
  
  return [];
}

/**
 * Валидировать маршрут (проверить что все точки проходимы и связаны)
 * @param {Array} waypoints — массив [{x, y}, ...]
 * @param {Set} occupiedPositions — Set занятых позиций "x,y" (только юниты)
 * @returns {Object} {valid: boolean, errors: Array}
 */
export function validateRoute(waypoints, occupiedPositions = null) {
  const errors = [];
  
  // Маршрут с 1 точкой валиден (юнит стоит на месте)
  if (!waypoints || waypoints.length < 1) {
    errors.push('Маршрут пуст');
    return { valid: false, errors };
  }
  
  if (waypoints.length === 1) {
    // Одноточечный маршрут — юнит остаётся на месте, это валидно
    return { valid: true, errors: [] };
  }
  
  // Проверяем каждый тайл через MAP_GRID (деревья и здания уже там)
  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    
    if (!isTileValid(wp.x, wp.y)) {
      errors.push(`Тайл ${i} (x:${wp.x}, y:${wp.y}) непроходим (дерево/здание)`);
    }
    
    // Проверяем занятость другими юнитами (кроме точки 0 — стартовая)
    if (occupiedPositions && i > 0) {
      const posKey = `${wp.x},${wp.y}`;
      if (occupiedPositions.has(posKey)) {
        errors.push(`Тайл ${i} (x:${wp.x}, y:${wp.y}) занят юнитом`);
      }
    }
  }
  
  // Проверяем что нет повторяющихся точек
  const seen = new Set();
  for (let i = 0; i < waypoints.length; i++) {
    const key = `${waypoints[i].x},${waypoints[i].y}`;
    if (seen.has(key)) {
      errors.push(`Дубликат точки ${i}: (${waypoints[i].x},${waypoints[i].y})`);
    }
    seen.add(key);
  }
  
  // Проверяем связность между точками
  for (let i = 0; i < waypoints.length - 1; i++) {
    const from = waypoints[i];
    const to = waypoints[i + 1];
    
    // Проверяем что точки соседние (по горизонтали или вертикали)
    const dx = Math.abs(from.x - to.x);
    const dy = Math.abs(from.y - to.y);
    if (!((dx === 1 && dy === 0) || (dx === 0 && dy === 1))) {
      errors.push(`Точки ${i} и ${i+1} не соседние: (${from.x},${from.y}) → (${to.x},${to.y})`);
    }
  }
  
  return { valid: errors.length === 0, errors };
}

/**
 * Получить позиции только юнитов
 * @param {Object} state — gameState
 * @param {string} excludeUnitId — ID юнита которого нужно исключить
 * @returns {Set} Set с позициями юнитов "x,y"
 */
export function getOccupiedPositions(state, excludeUnitId = null) {
  const occupied = new Set();
  
  // Только юниты (исключая мёртвых и указанный ID)
  if (state.units) {
    for (const u of state.units) {
      if (u.id !== excludeUnitId && u.status !== UNIT_STATUS.DEAD && u.x !== undefined) {
        occupied.add(`${u.x},${u.y}`);
      }
    }
  }
  
  log.debug('movement', `getOccupiedPositions: total=${occupied.size}`, [...occupied]);
  return occupied;
}

/**
 * Сгенерировать рандомный маршрут от стартовой точки.
 * Использует MAP_GRID для проверки проходимости тайлов (деревья и здания уже там).
 * @param {Object} startTile — стартовая точка {x, y}
 * @param {Object} prevTile — предыдущая точка (чтобы не возвращаться)
 * @param {Set} unitPositions — позиции других юнитов (динамические)
 * @returns {Array} массив точек [{x, y}, ...]
 */
export function generateRandomRoute(startTile, prevTile = null, unitPositions = null) {
  // Проверяем стартовую точку через MAP_GRID
  if (!isTileValid(startTile.x, startTile.y)) {
    log.warn('movement', 'Стартовая точка непроходима:', startTile);
    return [startTile];
  }
  
  const minSteps = wanderingConfig?.minSteps || 3;
  const maxSteps = wanderingConfig?.maxSteps || 6;
  const steps = randomBetween(minSteps, maxSteps + 1);
  const route = [startTile];
  let current = startTile;
  let prev = prevTile;
  
  for (let i = 0; i < steps; i++) {
    // Находим всех соседей
    const neighbors = [
      { x: current.x - 1, y: current.y },
      { x: current.x + 1, y: current.y },
      { x: current.x, y: current.y - 1 },
      { x: current.x, y: current.y + 1 },
    ];
    
    // Фильтруем через MAP_GRID (деревья и здания уже учтены!)
    let validNeighbors = neighbors.filter(n => isTileValid(n.x, n.y));
    
    // Исключаем предыдущую точку если она есть
    if (prev && !tilesEqual(prev, startTile)) {
      validNeighbors = validNeighbors.filter(n => !tilesEqual(n, prev));
    }
    
    // Исключаем стартовую точку если есть другие варианты
    const hasOtherOptions = validNeighbors.some(n => !tilesEqual(n, startTile));
    if (hasOtherOptions) {
      validNeighbors = validNeighbors.filter(n => !tilesEqual(n, startTile));
    }
    
    // Исключаем позиции других юнитов (только они — динамические)
    if (unitPositions) {
      validNeighbors = validNeighbors.filter(n => {
        const key = `${n.x},${n.y}`;
        return !unitPositions.has(key);
      });
    }
    
    // Исключаем точки которые уже были в маршруте
    validNeighbors = validNeighbors.filter(n => !route.some(r => tilesEqual(r, n)));
    
    if (validNeighbors.length === 0) {
      // Нет куда идти, выходим
      break;
    }
    
    // Выбираем случайного соседа
    const next = validNeighbors[Math.floor(Math.random() * validNeighbors.length)];
    route.push(next);
    prev = current;
    current = next;
  }
  
  return route;
}

/**
 * Установить состояние анимации юнита
 * @param {Object} unit — юнит
 * @param {string} state — 'walk' или 'idle'
 */
function setAnimatorState(unit, state) {
  if (!unit.animator) return;
  
  if (unit.animatorState !== state) {
    unit.animator.setState(state);
    unit.animatorState = state;
  }
}

/**
 * Обновить перемещение юнитов (главная функция)
 * @param {Object} state — gameState
 * @param {number} deltaMs — время с последнего тика (мс)
 */
export function updateMovement(state, deltaMs) {
  // Пропускаем если выключено
  if (!wanderingConfig || !wanderingConfig.enabled) {
    return;
  }
  
  // DEBUG: показать позиции всех юнитов
  log.debug('movement', `Юниты в occupiedPositions:`);
  for (const u of state.units) {
    log.debug('movement', `  ${u.id}: (${u.x},${u.y}), status=${u.status}`);
  }
  
  for (const unit of state.units) {
    // Получаем позиции других юнитов (деревья и здания уже в MAP_GRID)
    const unitPositions = getOccupiedPositions(state, unit.id);
    
    // Пропускаем мёртвых и детей
    if (unit.status === UNIT_STATUS.DEAD) continue;
    if (unit.age === UNIT_AGE.CHILD) continue;
    
    // Пропускаем юнитов которые чем-то заняты
    if (unit.status !== UNIT_STATUS.IDLE && unit.status !== UNIT_STATUS.WANDERING && unit.status !== UNIT_STATUS.MOVING) {
      continue;
    }
    
    // Инициализируем movement если нет
    if (!unit.movement) {
      unit.movement = {
        currentPath: [],
        pathStep: 0,
        waitTimer: randomBetween(
          wanderingConfig.waitDurationMin || 2000,
          wanderingConfig.waitDurationMax || 4000
        ),
        isWaiting: true,
        lastTile: null
      };
      unit.status = UNIT_STATUS.WANDERING;
      continue;
    }
    
    const mv = unit.movement;
    
    // 1. Если ждёт — уменьшаем таймер
    if (mv.isWaiting) {
      setAnimatorState(unit, 'idle');
      
      mv.waitTimer -= deltaMs;
      
      if (mv.waitTimer <= 0) {
        mv.isWaiting = false;
        mv.waitTimer = 0;
        mv.currentPath = [];
        
        // Генерируем маршрут (деревья и здания учтены в MAP_GRID)
        const startTile = { x: unit.x, y: unit.y };
        let route = null;
        let validation = null;
        let attempts = 0;
        
        do {
          route = generateRandomRoute(startTile, mv.lastTile, unitPositions);
          validation = validateRoute(route, unitPositions);
          attempts++;
        } while (!validation.valid && attempts < 10);
        
        if (!validation.valid) {
          log.warn('movement', `Не удалось сгенерировать валидный маршрут для ${unit.id}:`, validation.errors);
          mv.isWaiting = true;
          mv.waitTimer = randomBetween(2000, 4000);
          continue;
        }
        
        mv.currentPath = route.slice(1);
        mv.pathStep = 0;
        mv.lastTile = route[route.length - 1];
        unit.status = UNIT_STATUS.MOVING;
      }
      continue;
    }
    
    // 2. Если нет пути — генерируем
    if (mv.currentPath.length === 0) {
      const startTile = { x: unit.x, y: unit.y };
      let route = null;
      let validation = null;
      let attempts = 0;
      
      do {
        route = generateRandomRoute(startTile, mv.lastTile, unitPositions);
        validation = validateRoute(route, unitPositions);
        attempts++;
      } while (!validation.valid && attempts < 3);
      
      if (!validation.valid) {
        log.warn('movement', `Не удалось сгенерировать валидный маршрут для ${unit.id}:`, validation.errors);
        mv.isWaiting = true;
        mv.waitTimer = randomBetween(2000, 4000);
        unit.status = UNIT_STATUS.WANDERING;
        setAnimatorState(unit, 'idle');
        continue;
      }
      
      mv.currentPath = route.slice(1);
      mv.pathStep = 0;
      mv.lastTile = route[route.length - 1];
      unit.status = UNIT_STATUS.MOVING;
      continue;
    }
    
    // 3. Двигаемся по пути
    const nextStep = mv.currentPath[mv.pathStep];
    
    if (!nextStep || mv.pathStep >= mv.currentPath.length) {
      mv.currentPath = [];
      mv.isWaiting = true;
      mv.waitTimer = randomBetween(
        wanderingConfig.waitDurationMin || 2000,
        wanderingConfig.waitDurationMax || 4000
      );
      unit.status = UNIT_STATUS.WANDERING;
      setAnimatorState(unit, 'idle');
      continue;
    }
    
    const tileConfig = getTileConfig();
    if (!tileConfig) {
      continue;
    }
    
    let targetPixel;
    try {
      targetPixel = tileToScreen(nextStep.x, nextStep.y);
    } catch (e) {
      continue;
    }
    
    setAnimatorState(unit, 'walk');
    
    const dx = targetPixel.screenX - (unit.renderX || 0);
    if (dx < 0) {
      unit.facing = -1;
    } else if (dx > 0) {
      unit.facing = 1;
    }
    
    const isNewTarget = (mv.targetRenderX !== targetPixel.screenX || mv.targetRenderY !== targetPixel.screenY);
    if (isNewTarget) {
      mv.targetRenderX = targetPixel.screenX;
      mv.targetRenderY = targetPixel.screenY;
      mv.interpolationProgress = 0;
      mv.startRenderX = unit.renderX;
      mv.startRenderY = unit.renderY;
    }
    
    if (mv.stepComplete) {
      unit.x = nextStep.x;
      unit.y = nextStep.y;
      
      mv.pathStep++;
      mv.stepComplete = false;
      
      // НЕ изменяем occupiedPositions - это влияет на других юнитов в том же цикле!
      // Позиция юнита уже учтена при генерации маршрута
    }
    
    mv.distanceToTarget = Math.sqrt(
      Math.pow(targetPixel.screenX - (unit.renderX || 0), 2) +
      Math.pow(targetPixel.screenY - (unit.renderY || 0), 2)
    );
  }
}
