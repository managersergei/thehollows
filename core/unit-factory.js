// core/unit-factory.js
// Единственное место создания юнитов в игре.
// Импортируется из systems/units.js и events/scripts.js.
// Использует константы из utils/constants.js.
// Характеристики читаются из data/units-data.json.

import { UNIT_STATUS, UNIT_AGE } from '../utils/constants.js';
import { getTileConfig, tileToScreen } from './tile-map.js';
import { randomBetween } from '../utils/math.js';

// Кэш конфига характеристик юнитов
let _unitsData = null;

// Установить конфиг характеристик юнитов (вызывается из main.js)
export function setUnitsData(data) {
  _unitsData = data;
}

// Генерирует уникальный ID для юнита
export function generateUnitId(state) {
  state.nextUnitId++;
  return `unit_${String(state.nextUnitId).padStart(3, '0')}`;
}

// Получить характеристики юнита по классу (экспортируется для reuse в других системах)
export function getClassStats(unitClass) {
  if (!_unitsData || !_unitsData.classes) {
    // Fallback если конфиг не загружен
    return { hp: 100, gatheringRate: 1.0, gatheringType: ['wood', 'ore', 'water', 'coal'], trainingTime: 50 };
  }
  const stats = _unitsData.classes[unitClass] || { hp: 100, gatheringRate: 1.0 };
  // Добавляем дефолты если не указаны
  return {
    hp: stats.hp || 100,
    gatheringRate: stats.gatheringRate || 1.0,
    gatheringType: stats.gatheringType || ['wood', 'ore', 'water', 'coal'],
    trainingTime: stats.trainingTime || 50,
  };
}

// Получить случайную позицию рядом с центром карты
// @param {Set} occupiedPositions — Set с занятыми позициями вида "x,y"
function getRandomPositionNearCenter(occupiedPositions = null) {
  const config = getTileConfig();
  if (!config || !config.map) {
    // Fallback: центр видимой области если карта ещё не инициализирована
    return { x: 10, y: 10 };
  }
  
  const { centerX, centerY, visibleRadius } = config.map;
  const offset = Math.min(2, Math.max(1, Math.floor(visibleRadius / 5)));
  
  // Пытаемся найти свободную позицию (максимум 10 попыток)
  for (let attempt = 0; attempt < 10; attempt++) {
    const x = centerX + Math.floor(Math.random() * (offset * 2 + 1)) - offset;
    const y = centerY + Math.floor(Math.random() * (offset * 2 + 1)) - offset;
    
    const posKey = `${x},${y}`;
    
    // Если позиция свободна или нет проверки занятых позиций
    if (!occupiedPositions || !occupiedPositions.has(posKey)) {
      return { x, y };
    }
  }
  
  // Fallback: если все позиции заняты — ищем любую точку в радиусе
  for (let x = centerX - offset; x <= centerX + offset; x++) {
    for (let y = centerY - offset; y <= centerY + offset; y++) {
      const posKey = `${x},${y}`;
      if (!occupiedPositions || !occupiedPositions.has(posKey)) {
        return { x, y };
      }
    }
  }
  
  // Крайний fallback: просто центр
  return { x: centerX, y: centerY };
}

// Создаёт нового юнита с заданными параметрами
export function createUnit(state, unitClass, unitSex, age = UNIT_AGE.ADULT) {
  const stats = getClassStats(unitClass);
  const maxHpMultiplier = _unitsData?.defaults?.maxHpMultiplier || 1.0;
  
  // Собрать занятые позиции из существующих юнитов
  const occupiedPositions = new Set(
    state.units
      .filter(u => u.status !== UNIT_STATUS.DEAD && u.x !== undefined)
      .map(u => `${u.x},${u.y}`)
  );
  
  const { x, y } = getRandomPositionNearCenter(occupiedPositions);

  // Вычисляем пиксельные координаты для рендеринга
  let renderX = 0, renderY = 0;
  const tileConfig = getTileConfig();
  if (tileConfig) {
    try {
      const screenPos = tileToScreen(x, y);
      renderX = screenPos.screenX;
      renderY = screenPos.screenY;
    } catch (e) {
      // Fallback если tileToScreen не работает
    }
  }

  return {
    id:         generateUnitId(state),
    class:      unitClass,
    sex:        unitSex,
    age:        age,
    status:     UNIT_STATUS.IDLE,
    task:       null,
    hp:         stats.hp,
    maxHp:      Math.floor(stats.hp * maxHpMultiplier),
    buildingId: null,
    ageTicks:   0,          // Счётчик тиков с последнего возраста (для старения)
    training:   null,       // { targetClass, ticksLeft, status } - null если не обучается
    gathering: {
      spotId: null,
      rate:   stats.gatheringRate,
    },
    // Movement система — для рандомного брождения
    movement: {
      currentPath: [],
      pathStep: 0,
      waitTimer: 2000 + Math.random() * 2000, // начальная пауза 2-4 сек
      isWaiting: true,
      lastTile: null,
    },
    // Позиция на карте (tile координаты)
    x,
    y,
    // Позиция для рендеринга (пиксели)
    renderX,
    renderY,
    // Направление: 1 = вправо, -1 = влево (для поворота спрайта)
    facing: 1,
    // Аниматор спрайтов (загружается отдельно, может быть null)
    animator: null,
    // Текущее состояние анимации: 'idle' или 'walk'
    animatorState: 'idle',
  };
}

/**
 * Инициализировать аниматоры для всех юнитов
 * @param {Array} units — массив юнитов
 */
export async function initUnitAnimators(units) {
  const { getAnimationConfig, SpriteAnimator } = await import('../utils/sprite-animator.js');
  
  for (const unit of units) {
    const config = getAnimationConfig(unit.class);
    try {
      unit.animator = await SpriteAnimator.preload(config);
      // Установить начальное состояние idle
      unit.animator.setState('idle');
      unit.animatorState = 'idle';
    } catch (e) {
      console.warn(`Не удалось загрузить аниматор для юнита ${unit.id}:`, e);
    }
  }
}