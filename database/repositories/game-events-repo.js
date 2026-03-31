// database/repositories/game-events-repo.js
// Репозиторий для работы с игровыми событиями (нарративными скриптами).

import { BaseRepository } from './base-repo.js';
import { query, execute } from '../sqlite-connector.js';

export class GameEventsRepository extends BaseRepository {
  constructor() {
    super('game_events');
  }

  // Получить все активные события
  getActive() {
    return query('SELECT * FROM game_events WHERE active = 1');
  }

  // Получить все однократные события
  getOnes() {
    return query('SELECT * FROM game_events WHERE once = 1');
  }

  // Получить событие по условию (для триггера)
  getByConditionType(conditionType) {
    return query('SELECT * FROM game_events WHERE condition_type = ? AND active = 1', [conditionType]);
  }

  // Получить событие по ID с распарсенными параметрами
  getEventWithParsedAction(eventId) {
    const results = query('SELECT * FROM game_events WHERE id = ?', [eventId]);
    if (results.length === 0) return null;

    const event = results[0];
    // Распарсить action_params если есть
    if (event.action_params) {
      try {
        event.actionParsed = JSON.parse(event.action_params);
      } catch {
        event.actionParsed = null;
      }
    }
    return event;
  }

  // Получить все события в формате для scripts.js
  getAllForScripts() {
    const results = query('SELECT * FROM game_events');
    return results.map(row => ({
      id: row.id,
      description: row.description,
      active: row.active === 1,
      once: row.once === 1,
      condition: {
        type: row.condition_type,
        resource: row.condition_key, // для resource_gte
        value: row.condition_value
      },
      action: row.action_params ? JSON.parse(row.action_params) : { type: row.action_type }
    }));
  }

  // Отключить событие (после выполнения однократного)
  deactivate(eventId) {
    execute('UPDATE game_events SET active = 0 WHERE id = ?', [eventId]);
  }

  // Включить событие
  activate(eventId) {
    execute('UPDATE game_events SET active = 1 WHERE id = ?', [eventId]);
  }
}

// Экспорт singleton
export const gameEventsRepo = new GameEventsRepository();
