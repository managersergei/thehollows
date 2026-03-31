// events/game-events.js
// Pub/sub для игровых событий: смерть юнита, завершение строительства,
// рождение ребёнка, начало волны и т.д.
//
// Системы публикуют события через emit().
// Другие системы и UI подписываются через on().
// Это позволяет системам общаться без прямых импортов друг друга.
//
// НЕ использовать для нарративных скриптов — для них events/scripts.js

import { GAME_EVENT } from '../utils/constants.js';
import { log }        from '../utils/logger.js';

class GameEventBus {
  constructor() {
    // { eventType: [handler, handler, ...] }
    this._listeners = {};
  }

  // Подписаться на событие
  on(eventType, handler) {
    if (!this._listeners[eventType]) {
      this._listeners[eventType] = [];
    }
    this._listeners[eventType].push(handler);
  }

  // Отписаться от события
  off(eventType, handler) {
    if (!this._listeners[eventType]) return;
    this._listeners[eventType] = this._listeners[eventType]
      .filter(h => h !== handler);
  }

  // Опубликовать событие. payload — любые данные о событии.
  emit(eventType, payload = {}) {
    log.debug('events', `${eventType} ${JSON.stringify(payload)}`);

    const handlers = this._listeners[eventType];
    if (!handlers || handlers.length === 0) return;

    for (const handler of handlers) {
      try {
        handler(payload);
      } catch (err) {
        log.error('events', `Ошибка в обработчике ${eventType}: ${err.message}`);
      }
    }
  }

  // Очистить все подписки (используется при reset/load)
  clear() {
    this._listeners = {};
  }
}

export const gameEvents = new GameEventBus();

// ── Примеры использования ─────────────────────────────
//
// Публикация (в systems/units.js):
//   gameEvents.emit(GAME_EVENT.UNIT_DIED, { unitId: unit.id, class: unit.class });
//
// Подписка (в systems/happiness.js):
//   gameEvents.on(GAME_EVENT.UNIT_DIED, ({ unitId }) => {
//     // уменьшить счастье
//   });
//
// Подписка (в ui/hud.js):
//   gameEvents.on(GAME_EVENT.BUILDING_COMPLETE, ({ buildingType }) => {
//     // показать уведомление
//   });
