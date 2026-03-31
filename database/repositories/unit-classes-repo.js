// database/repositories/unit-classes-repo.js
// Репозиторий для работы с классами юнитов.

import { getDatabase } from '../db-connector.js';

export class UnitClassesRepository {
  constructor() {
    /** @type {string} */
    this.storeName = 'unitClasses';
  }

  /** @returns {IDBDatabase} */
  get db() {
    return getDatabase();
  }

  /**
   * Получить характеристики класса по ID
   * @param {string} classId
   * @returns {Promise<{hp: number, gatheringRate: number}|null>}
   */
  async getClassStats(classId) {
    const entry = await this.db.get(this.storeName, classId);
    if (!entry) return null;
    return {
      hp: entry.maxHp,
      gatheringRate: entry.gatheringRate
    };
  }

  /**
   * Получить все классы в формате для unit-factory
   * @returns {Promise<Object>}
   */
  async getAllClassesForFactory() {
    const all = await this.db.getAll(this.storeName);
    const classes = {};
    for (const entry of all) {
      classes[entry.id] = {
        hp: entry.maxHp,
        gatheringRate: entry.gatheringRate
      };
    }
    return classes;
  }

  /**
   * Получить описание класса
   * @param {string} classId
   * @returns {Promise<string|null>}
   */
  async getDescription(classId) {
    const entry = await this.db.get(this.storeName, classId);
    return entry?.description ?? null;
  }

  /**
   * Список всех классов
   * @returns {Promise<string[]>}
   */
  async getAllClassIds() {
    const all = await this.db.getAll(this.storeName);
    return all.map(e => e.id);
  }
}

export const unitClassesRepo = new UnitClassesRepository();
