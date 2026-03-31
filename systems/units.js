// systems/units.js
// Управление юнитами: спавн, старение, задачи, смерть.

import { UNIT_STATUS, UNIT_AGE, UNIT_CLASS, UNIT_SEX, GAME_EVENT } from '../utils/constants.js';
import { gameEvents } from '../events/game-events.js';
import { log } from '../utils/logger.js';
import { chance } from '../utils/math.js';
import { createUnit } from '../core/unit-factory.js';

// Кэш конфига старения (заполняется при инициализации)
let agingConfig = null;

// Установить конфиг старения (вызывается из main.js)
export function setAgingConfig(config) {
  agingConfig = config;
}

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

// Обработка старения юнитов
function processAging(state) {
  if (!agingConfig) return;

  const childTicks = agingConfig.child_ticks || 200;
  const adultTicks = agingConfig.adult_ticks || 600;

  for (const unit of state.units) {
    // Пропускаем мёртвых
    if (unit.status === UNIT_STATUS.DEAD) continue;

    // Увеличиваем счётчик тиков
    unit.ageTicks = (unit.ageTicks || 0) + 1;

    let newAge = null;

    // Проверяем переходы по возрастам
    switch (unit.age) {
      case UNIT_AGE.CHILD:
        if (unit.ageTicks >= childTicks) {
          newAge = UNIT_AGE.ADULT;
        }
        break;
      case UNIT_AGE.ADULT:
        if (unit.ageTicks >= adultTicks) {
          newAge = UNIT_AGE.VETERAN;
        }
        break;
      // VETERAN не стареет дальше (пока)
    }

    // Если возраст изменился
    if (newAge) {
      const oldAge = unit.age;
      unit.age = newAge;
      unit.ageTicks = 0;

      // Дети не работают — сбрасываем задачу при переходе во взрослые
      if (newAge === UNIT_AGE.ADULT || newAge === UNIT_AGE.VETERAN) {
        // Юнит теперь может работать
        log.info('units', `Юнит ${unit.id} повзрослел: ${oldAge} → ${newAge}`);
      }

      // Испускаем событие
      gameEvents.emit(GAME_EVENT.UNIT_AGED, {
        unitId: unit.id,
        oldAge,
        newAge,
        class: unit.class,
      });

      state.dirty = true;
    }
  }
}

// Обработка детей — они не работают
function processChildren(state) {
  for (const unit of state.units) {
    if (unit.status === UNIT_STATUS.DEAD) continue;
    if (unit.age !== UNIT_AGE.CHILD) continue;

    // Дети не могут работать — сбрасываем задачу и статус
    if (unit.status === UNIT_STATUS.WORKING) {
      unit.status = UNIT_STATUS.IDLE;
      unit.task = null;
      if (unit.gathering) {
        unit.gathering.spotId = null;
      }
      log.debug('units', `Ребёнок ${unit.id} не может работать — сброшен статус`);
      state.dirty = true;
    }

    // Также не могут обучаться (пока)
    if (unit.training && unit.training.status !== 'none') {
      // Отменяем обучение для детей
      unit.training = null;
      log.debug('units', `Ребёнок ${unit.id} не может обучаться — обучение отменено`);
      state.dirty = true;
    }
  }
}

// Обработка тика для юнитов: старение, задачи, смерть
export function updateUnits(state, deltaMs) {
  processAging(state);
  processChildren(state);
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
export function spawnUnit(state, unitClass = UNIT_CLASS.WORKER, age = UNIT_AGE.ADULT) {
  const sex = chance(0.5) ? UNIT_SEX.MALE : UNIT_SEX.FEMALE;
  const unit = createUnit(state, unitClass, sex, age);

  state.units.push(unit);
  gameEvents.emit(GAME_EVENT.UNIT_BORN, { unitId: unit.id, class: unit.class, age });
  state.dirty = true;

  log.info('units', `Спавн юнита ${unit.id} (класс: ${unit.class}, возраст: ${age})`);
  return unit;
}
