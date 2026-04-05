// systems/movement.js
// Управление перемещением юнитов: рандомное брождение, патфайндинг.
// Вызывается из loop.js после updateUnits().

import { UNIT_STATUS, UNIT_AGE } from '../utils/constants.js';
import { getTileConfig, tileToScreen } from '../core/tile-map.js';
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
 * Проверить является ли тайл проходимым
 * @param {number} x — координата X на сетке
 * @param {number} y — координата Y на сетке
 * @returns {boolean} true если тайл в пределах карты
 */
export function isValidTile(x, y) {
  const config = getTileConfig();
  if (!config || !config.map) return false;
  
  const totalSize = config.map.totalSize;
  return x >= 0 && x < totalSize && y >= 0 && y < totalSize;
}

/**
 * Проверить находится ли тайл в пределах допустимого радиуса от центра
 * @param {number} x — координата X
 * @param {number} y — координата Y
 * @returns {boolean} true если в пределах
 */
export function isWithinRadius(x, y) {
  const config = getTileConfig();
  if (!config || !config.map) return false;
  
  const { centerX, centerY, visibleRadius } = config.map;
  const maxDist = wanderingConfig?.maxDistanceFromCenter || visibleRadius;
  
  const distance = Math.sqrt(Math.pow(x - centerX, 2) + Math.pow(y - centerY, 2));
  return distance <= maxDist;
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
  if (!isValidTile(from.x, from.y) || !isValidTile(to.x, to.y)) {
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
      
      if (!visited.has(key) && isValidTile(neighbor.x, neighbor.y)) {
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
  if (!isValidTile(from.x, from.y) || !isValidTile(to.x, to.y)) {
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
      
      if (!visited.has(key) && isValidTile(neighbor.x, neighbor.y)) {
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
 * @param {Set} occupiedPositions — Set занятых позиций "x,y"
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
  
  // Проверяем каждый тайл
  for (let i = 0; i < waypoints.length; i++) {
    const wp = waypoints[i];
    
    if (!isValidTile(wp.x, wp.y)) {
      errors.push(`Тайл ${i} (x:${wp.x}, y:${wp.y}) вне карты`);
    }
    
    // Проверяем занятость (кроме точки 0 — стартовая, и последней точки — юнит может прийти на занятый тайл)
    if (occupiedPositions && i > 0 && i < waypoints.length - 1) {
      const posKey = `${wp.x},${wp.y}`;
      if (occupiedPositions.has(posKey)) {
        errors.push(`Тайл ${i} (x:${wp.x}, y:${wp.y}) занят`);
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
 * Собрать занятые позиции из живых юнитов
 * @param {Array} units — массив юнитов
 * @param {string} excludeUnitId — ID юнита которого нужно исключить
 * @returns {Set} Set с позициями "x,y"
 */
export function getOccupiedPositions(units, excludeUnitId = null) {
  return new Set(
    units
      .filter(u => u.id !== excludeUnitId && u.status !== UNIT_STATUS.DEAD && u.x !== undefined)
      .map(u => `${u.x},${u.y}`)
  );
}

/**
 * Сгенерировать рандомный маршрут от стартовой точки
 * @param {Object} startTile — стартовая точка {x, y}
 * @param {Object} prevTile — предыдущая точка (чтобы не возвращаться)
 * @param {Set} occupiedPositions — занятые позиции
 * @returns {Array} массив точек [{x, y}, ...]
 */
export function generateRandomRoute(startTile, prevTile = null, occupiedPositions = null) {
  if (!isValidTile(startTile.x, startTile.y)) {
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
    // Находим всех проходимых соседей
    const neighbors = [
      { x: current.x - 1, y: current.y },
      { x: current.x + 1, y: current.y },
      { x: current.x, y: current.y - 1 },
      { x: current.x, y: current.y + 1 },
    ];
    
    // Фильтруем: только в пределах карты (убрали isWithinRadius - юниты могут бродить по всей карте)
    let validNeighbors = neighbors.filter(n => 
      isValidTile(n.x, n.y)
    );
    
    // Исключаем предыдущую точку если она есть
    if (prev && !tilesEqual(prev, startTile)) {
      validNeighbors = validNeighbors.filter(n => !tilesEqual(n, prev));
    }
    
    // Исключаем стартовую точку если есть другие варианты
    const hasOtherOptions = validNeighbors.some(n => !tilesEqual(n, startTile));
    if (hasOtherOptions) {
      validNeighbors = validNeighbors.filter(n => !tilesEqual(n, startTile));
    }
    
    // Исключаем занятые позиции
    if (occupiedPositions) {
      validNeighbors = validNeighbors.filter(n => !occupiedPositions.has(`${n.x},${n.y}`));
    }
    
    // Исключаем точки которые уже были в маршруте
    validNeighbors = validNeighbors.filter(n => !route.some(r => tilesEqual(r, n)));
    
    if (validNeighbors.length === 0) {
      // Нет куда идти, выходим
      break;
    }
    
    // Выбираем случайного соседа
    const next = validNeighbors[Math.floor(Math.random() * validNeighbors.length)];
    
    if (!isValidTile(next.x, next.y)) {
      log.warn('movement', `Ошибка: выбран невалидный сосед (${next.x},${next.y})`);
      break;
    }
    
    route.push(next);
    prev = current;
    current = next;
  }
  
  log.debug('movement', `Сгенерирован маршрут: ${route.length} точек`, route);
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
    log.debug('movement', `Юнит ${unit.id} анимация: ${state}`);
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
    log.debug('movement', `wandering выключен или конфиг пуст: enabled=${wanderingConfig?.enabled}`);
    return;
  }
  
  log.debug('movement', `=== updateMovement начало: ${state.units.length} юнитов, deltaMs=${deltaMs} ===`);
  
  const occupiedPositions = getOccupiedPositions(state.units);
  
  for (const unit of state.units) {
    // Пропускаем мёртвых и детей
    if (unit.status === UNIT_STATUS.DEAD) continue;
    if (unit.age === UNIT_AGE.CHILD) continue;
    
    // Пропускаем юнитов которые чем-то заняты (кроме IDLE, WANDERING, MOVING)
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
      // Переводим в режим WANDERING
      unit.status = UNIT_STATUS.WANDERING;
      log.debug('movement', `Юнит ${unit.id} начал ожидание перед брождением`);
      continue;
    }
    
    const mv = unit.movement;
    
    // 1. Если ждёт — уменьшаем таймер
    if (mv.isWaiting) {
      // Устанавливаем анимацию idle пока ждём
      setAnimatorState(unit, 'idle');
      
      mv.waitTimer -= deltaMs;
      
      if (mv.waitTimer <= 0) {
        mv.isWaiting = false;
        mv.waitTimer = 0;
        mv.currentPath = [];
        
        // Генерируем маршрут
        const startTile = { x: unit.x, y: unit.y };
        let route = null;
        let validation = null;
        let attempts = 0;
        
        do {
          route = generateRandomRoute(startTile, mv.lastTile, occupiedPositions);
          validation = validateRoute(route, occupiedPositions);
          attempts++;
        } while (!validation.valid && attempts < 10);
        
        if (!validation.valid) {
          log.warn('movement', `Не удалось сгенерировать маршрут для ${unit.id}:`, validation.errors);
          mv.isWaiting = true;
          mv.waitTimer = randomBetween(2000, 4000);
          continue;
        }
        
        // Сохраняем маршрут (исключаем стартовую точку)
        mv.currentPath = route.slice(1);
        mv.pathStep = 0;
        mv.lastTile = route[route.length - 1];
        unit.status = UNIT_STATUS.MOVING;
        
        log.debug('movement', `Юнит ${unit.id} начал движение по маршруту: ${mv.currentPath.length} точек`);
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
        route = generateRandomRoute(startTile, mv.lastTile, occupiedPositions);
        validation = validateRoute(route, occupiedPositions);
        attempts++;
      } while (!validation.valid && attempts < 3);
      
      if (!validation.valid) {
        log.warn('movement', `Не удалось сгенерировать маршрут для ${unit.id}`);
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
      // Достигли конца пути
      mv.currentPath = [];
      mv.isWaiting = true;
      mv.waitTimer = randomBetween(
        wanderingConfig.waitDurationMin || 2000,
        wanderingConfig.waitDurationMax || 4000
      );
      unit.status = UNIT_STATUS.WANDERING;
      // Устанавливаем анимацию idle при остановке
      setAnimatorState(unit, 'idle');
      log.debug('movement', `Юнит ${unit.id} завершил маршрут, ожидание ${mv.waitTimer}мс`);
      continue;
    }
    
    // Проверяем что tile-map инициализирован
    const tileConfig = getTileConfig();
    if (!tileConfig) {
      // Пропускаем если карта ещё не готова
      continue;
    }
    
    // Вычисляем целевую позицию в пикселях
    let targetPixel;
    try {
      targetPixel = tileToScreen(nextStep.x, nextStep.y);
    } catch (e) {
      log.warn('movement', `Ошибка tileToScreen: ${e.message}`);
      continue;
    }
    
    // Устанавливаем анимацию walk при движении
    setAnimatorState(unit, 'walk');
    
    // Устанавливаем направление (facing) для поворота спрайта
    const dx = targetPixel.screenX - (unit.renderX || 0);
    if (dx < 0) {
      unit.facing = -1; // влево
    } else if (dx > 0) {
      unit.facing = 1;  // вправо
    }
    
    // Устанавливаем ЦЕЛЬ для интерполяции в render-loop.js
    // Если цель уже установлена и совпадает - не меняем
    // Если цель новая - сбрасываем прогресс
    const isNewTarget = (mv.targetRenderX !== targetPixel.screenX || mv.targetRenderY !== targetPixel.screenY);
    if (isNewTarget) {
      mv.targetRenderX = targetPixel.screenX;
      mv.targetRenderY = targetPixel.screenY;
      mv.interpolationProgress = 0;
      
      // Сохраняем начальную позицию для интерполяции (НЕ меняем renderX/Y сразу!)
      mv.startRenderX = unit.renderX;
      mv.startRenderY = unit.renderY;
      
      // НЕ прыгаем на цель сразу! render-loop.js сделает интерполяцию
      // unit.renderX/Y остается для плавного движения
      // Только обновляем если это первый шаг (юнит стоял на месте)
      if (unit.renderX === 0 || unit.renderY === 0) {
        unit.renderX = targetPixel.screenX;
        unit.renderY = targetPixel.screenY;
      }
      
      log.debug('movement', `Юнит ${unit.id} новая цель: (${targetPixel.screenX}, ${targetPixel.screenY}), интерполяция в render-loop`);
    }
    
    // Проверяем достижение через renderX/Y ( render-loop уже интерполировал! )
    // Если renderX ≈ targetPixel — render-loop уже дошёл до цели
    const renderDistX = Math.abs((unit.renderX || 0) - targetPixel.screenX);
    const renderDistY = Math.abs((unit.renderY || 0) - targetPixel.screenY);
    
    // Достигли текущей точки пути (render-loop уже интерполировал)
    // НЕ телепортируем — render-loop плавно интерполирует до цели
    if (renderDistX < 3 && renderDistY < 3) {
      // Юнит на месте — обновляем только tile координаты
      unit.x = nextStep.x;
      unit.y = nextStep.y;
      // НЕ обновляем renderX/Y — render-loop уже интерполировал!
      // renderX/Y остаётся как есть до следующего шага
      
      mv.pathStep++;
      
      // Очищаем цель — movement.js установит новую на следующий шаг
      mv.targetRenderX = null;
      mv.targetRenderY = null;
      
      // Обновляем занятые позиции
      occupiedPositions.delete(`${unit.x},${unit.y}`);
      occupiedPositions.add(`${nextStep.x},${nextStep.y}`);
      
      log.debug('movement', `Юнит ${unit.id} достиг тайла (${nextStep.x},${nextStep.y}), шаг ${mv.pathStep}`);
      continue;
    }
    
    // Расстояние для анимации (для справки)
    const dist = Math.sqrt(
      Math.pow(targetPixel.screenX - (unit.renderX || 0), 2) +
      Math.pow(targetPixel.screenY - (unit.renderY || 0), 2)
    );
    
    // Расстояние для анимации (для справки, используется в render-loop)
    mv.distanceToTarget = dist;
  }
}