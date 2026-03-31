// core/input-queue.js
// Все действия игрока накапливаются здесь.
// loop.js применяет их атомарно в начале каждого тика —
// до того как системы начнут расчёты.
// Это предотвращает грязные состояния когда тик происходит
// между несколькими кликами игрока.

import { ACTION } from '../utils/constants.js';
import { log } from '../utils/logger.js';

class InputQueue {
  constructor() {
    this._queue = [];
  }

  // UI вызывает этот метод при каждом действии игрока
  enqueue(action) {
    if (!action?.type) {
      log.warn('input-queue', `Получено действие без type: ${JSON.stringify(action)}`);
      return;
    }
    this._queue.push(action);
    log.debug('input-queue', `Добавлено: ${action.type}`);
  }

  // loop.js вызывает в начале каждого тика.
  // Возвращает все накопленные действия и очищает очередь.
  flush() {
    const actions = [...this._queue];
    this._queue = [];
    return actions;
  }

  get length() {
    return this._queue.length;
  }
}

export const inputQueue = new InputQueue();

// Примеры действий которые UI будет класть в очередь:
//
// inputQueue.enqueue({
//   type: ACTION.ASSIGN_TASK,
//   unitId: 'unit_03',
//   task: TASK_TYPE.GATHER,
//   target: RESOURCE_TYPE.WOOD,
// });
//
// inputQueue.enqueue({
//   type: ACTION.START_BUILDING,
//   buildingType: BUILDING_TYPE.SAWMILL,
//   position: { x: 3, y: 5 },
// });
//
// inputQueue.enqueue({
//   type: ACTION.SEND_TO_FIGHT,
//   unitId: 'soldier_01',
//   zombieId: 'zombie_04',
// });
