// systems/units.js
// Управление юнитами: спавн, старение, задачи, смерть.
// Создаётся в Фазе 1 — базовый спавн. Расширения — в следующих фазах.

import { gameState } from '../core/state.js';
import { UNIT_STATUS, UNIT_AGE, UNIT_CLASS, UNIT_SEX, GAME_EVENT } from '../utils/constants.js';
import { gameEvents } from '../events/game-events.js';
import { log } from '../utils/logger.js';
import { randomBetween, chance } from '../utils/math.js';

// Подписаться на события спавна
gameEvents.on(GAME_EVENT.UNIT_BORN, ({ unitClass }) => {
  spawnUnit(unitClass);
});

// Генерирует уникальный ID для юнита из state
function generateUnitId() {
  gameState.nextUnitId++;
  return `unit_${String(gameState.nextUnitId).padStart(3, '0')}`;
}

// Создаёт нового юнита с заданными параметрами
function createUnit(unitClass, unitSex, age = UNIT_AGE.ADULT) {
  return {
    id:       generateUnitId(),
    class:    unitClass,
    sex:      unitSex,
    age:      age,
    status:   UNIT_STATUS.IDLE,
    task:     null,
    hp:       100,
    maxHp:    100,
    buildingId: null, // где живёт
    gathering: {
      spotId: null,   // ID точки ресурсов где работает
      rate: 1,        // текущая скорость добычи
    },
  };
}

// Спавн начальных 5 юнитов (4 рабочих + 1 солдат)
// Вызывается из main.js после initState()
export function spawnStartingUnits() {
  const units = gameState.units;
  const numUnits = 5;

  for (let i = 0; i < numUnits; i++) {
    // Первый — солдат, остальные — рабочие
    const unitClass = i === 0 ? UNIT_CLASS.SOLDIER : UNIT_CLASS.WORKER;
    const unitSex = i < 3 ? UNIT_SEX.MALE : UNIT_SEX.FEMALE;

    const unit = createUnit(
      unitClass,
      unitSex,
      UNIT_AGE.ADULT
    );
    units.push(unit);
  }

  gameState.dirty = true;
  log.info('units', `Спавн ${numUnits} начальных юнитов`);
}

// Вызов при старте игры — добавить в main.js после initState()
// spawnStartingUnits();

// Обработка тика для юнитов: старение, задачи, смерть
// Пока заглушка — расширять по мере разработки
export function updateUnits(deltaMs) {
  // Пока ничего не делаем — нужны системы ресурсов для потребления
  // Потом: старение, болезни, смерть от голода/жажды
}

// Обработка смерти юнита
export function handleUnitDeath(unitId) {
  const unit = gameState.units.find(u => u.id === unitId);
  if (!unit) return;

  unit.status = UNIT_STATUS.DEAD;
  gameEvents.emit('unit_died', { unitId, class: unit.class });
  gameState.dirty = true;
  log.info('units', `Юнит ${unitId} погиб`);
}

// Спавн нового юнита (из скриптов или рождения)
export function spawnUnit(unitClass = UNIT_CLASS.WORKER) {
  const sex = chance(0.5) ? UNIT_SEX.MALE : UNIT_SEX.FEMALE;
  const unit = createUnit(unitClass, sex, UNIT_AGE.ADULT);

  gameState.units.push(unit);
  gameEvents.emit('unit_born', { unitId: unit.id, class: unit.class });
  gameState.dirty = true;

  log.info('units', `Спавн юнита ${unit.id} (класс: ${unit.class})`);
  return unit;
}