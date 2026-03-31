// database/repositories/game-events-repo.js
// Репозиторий для работы с игровыми событиями (нарративными скриптами).

import { getDatabase } from '../db-connector.js';

export class GameEventsRepository {
  constructor() {
    /** @type {string} */
    this.storeName = 'gameEvents';
  }

  /** @returns {IDBDatabase} */
  get db() {
    return getDatabase();
  }

  /**
   * Получить все активные события
   * @returns {Promise<Object[]>}
   */
  async getActive() {
    const all = await this.db.getAll(this.storeName);
    return all.filter(e => e.active === 1);
  }

  /**
   * Получить все однократные события
   * @returns {Promise<Object[]>}
   */
  async getOnes() {
    const all = await this.db.getAll(this.storeName);
    return all.filter(e => e.once === 1);
  }

  /**
   * Получить событие по условию
   * @param {string} conditionType
   * @returns {Promise<Object[]>}
   */
  async getByConditionType(conditionType) {
    const all = await this.db.getAll(this.storeName);
    return all.filter(e => e.conditionType === conditionType && e.active === 1);
  }

  /**
   * Получить событие по ID с распарсенными параметрами
   * @param {string} eventId
   * @returns {Promise<Object|null>}
   */
  async getEventWithParsedAction(eventId) {
    const event = await this.db.get(this.storeName, eventId);
    if (!event) return null;

    // Распарсить actionParams если есть
    if (event.actionParams) {
      try {
        event.actionParsed = JSON.parse(event.actionParams);
      } catch {
        event.actionParsed = null;
      }
    }
    return event;
  }

  /**
   * Получить все события в формате для scripts.js
   * @returns {Promise<Object[]>}
   */
  async getAllForScripts() {
    const all = await this.db.getAll(this.storeName);
    return all.map(entry => ({
      id: entry.id,
      description: entry.description,
      active: entry.active === 1,
      once: entry.once === 1,
      condition: {
        type: entry.conditionType,
        resource: entry.conditionKey,
        value: entry.conditionValue
      },
      action: entry.actionParams ? JSON.parse(entry.actionParams) : { type: entry.actionType }
    }));
  }

  /**
   * Отключить событие (после выполнения однократного)
   * @param {string} eventId
   */
  async deactivate(eventId) {
    const tx = this.db.transaction(this.storeName, 'readwrite');
    const store = tx.objectStore(this.storeName);
    const event = await store.get(eventId);
    if (event) {
      event.active = 0;
      await store.put(event);
    }
    await tx.done;
  }

  /**
   * Включить событие
   * @param {string} eventId
   */
  async activate(eventId) {
    const tx = this.db.transaction(this.storeName, 'readwrite');
    const store = tx.objectStore(this.storeName);
    const event = await store.get(eventId);
    if (event) {
      event.active = 1;
      await store.put(event);
    }
    await tx.done;
  }
}

export const gameEventsRepo = new GameEventsRepository();
