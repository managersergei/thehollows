// database/repositories/resource-spots-repo.js
// Репозиторий для работы с точками ресурсов.

import { getDatabase } from '../db-connector.js';

export class ResourceSpotsRepository {
  constructor() {
    /** @type {string} */
    this.storeName = 'resourceSpots';
  }

  /** @returns {IDBDatabase} */
  get db() {
    return getDatabase();
  }

  /**
   * Получить все точки ресурсов в формате для resources.js
   * @returns {Promise<Object[]>}
   */
  async getAllForInit() {
    const all = await this.db.getAll(this.storeName);
    return all.map(entry => ({
      id: entry.id,
      type: entry.type,
      name: entry.name,
      totalAmount: entry.totalAmount,
      baseRate: entry.baseRate,
      requiresTech: entry.requiresTech,
      available: !entry.requiresTech
    }));
  }

  /**
   * Получить точку по ID
   * @param {string} spotId
   * @returns {Promise<Object|null>}
   */
  async getSpotById(spotId) {
    return this.db.get(this.storeName, spotId);
  }

  /**
   * Проверить требуется ли технология
   * @param {string} spotId
   * @returns {Promise<string|null>}
   */
  async requiresTech(spotId) {
    const spot = await this.getSpotById(spotId);
    return spot?.requiresTech ?? null;
  }
}

export const resourceSpotsRepo = new ResourceSpotsRepository();
