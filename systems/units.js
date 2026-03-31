// systems/units.js
// Управление юнитами: спавн, старение, задачи, смерть.
// Создаётся в Фазе 1 — базовый спавн. Расширения — в следующих фазах.

import { UNIT_STATUS, UNIT_AGE, UNIT_CLASS, UNIT_SEX, GAME_EVENT } from '../utils/constants.js';
import { gameEvents } from '../events/game-events.js';
import { log } from '../utils/logger.js';
import { chance } from '../utils/math.js';
import { createUnit } from '../core/unit-factory.js';

// Спавн начальных 5 юнитов (4 рабочих + 1 солдат)
// Вызывается из main.js после initState(state)
export function spawnStartingUnits(state) {
  const units = state.units;
  const numUnits = 5;

  for (let i = 0; i < numUnits; i++) {
    // Первый — солдат, остальные — рабочие
    const unitClass = i === 0 ? UNIT_CLASS.SOLDIER : UNIT_CLASS.WORKER;
    const unitSex = i < 3 ? UNIT_SEX.MALE : UNIT_SEX.FEMALE;

    const unit = createUnit(
      state,
      unitClass,
      unitSex,
      UNIT_AGE.ADULT
    );
    units.push(unit);
  }

  state.dirty = true;
  log.info('units', `Спавн ${numUnits} начальных юнитов`);
}

// Вызов при старте игры — добавить в main.js после initState(state)
// spawnStartingUnits(state);

// Обработка тика для юнитов: старение, задачи, смерть
// Пока заглушка — расширять по мере разработки
export function updateUnits(state, deltaMs) {
  // Пока ничего не делаем — нужны системы ресурсов для потребления
  // Потом: старение, болезни, смерть от голода/жажды
}

// Обработка смерти юнита (принимает state как параметр)
export function handleUnitDeath(state, unitId) {
  const unit = state.units.find(u => u.id === unitId);
  if (!unit) return;

  unit.status = UNIT_STATUS.DEAD;
  gameEvents.emit(GAME_EVENT.UNIT_DIED, { unitId, class: unit.class });
  state.dirty = true;
  log.info('units', `Юнит ${unitId} погиб`);
}

// Спавн нового юнита (из скриптов или рождения) — принимает state как параметр
export function spawnUnit(state, unitClass = UNIT_CLASS.WORKER) {
  const sex = chance(0.5) ? UNIT_SEX.MALE : UNIT_SEX.FEMALE;
  const unit = createUnit(state, unitClass, sex, UNIT_AGE.ADULT);

  state.units.push(unit);
  gameEvents.emit(GAME_EVENT.UNIT_BORN, { unitId: unit.id, class: unit.class });
  state.dirty = true;

  log.info('units', `Спавн юнита ${unit.id} (класс: ${unit.class})`);
  return unit;
}
