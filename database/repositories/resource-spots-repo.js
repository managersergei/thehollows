// database/repositories/resource-spots-repo.js
// Репозиторий для работы с точками ресурсов.

import { BaseRepository } from './base-repo.js';
import { query } from '../sqlite-connector.js';

export class ResourceSpotsRepository extends BaseRepository {
  constructor() {
    super('resource_spots');
  }

  // Получить все точки ресурсов в формате для resources.js
  getAllForInit() {
    const results = query('SELECT * FROM resource_spots');
    return results.map(row => ({
      id: row.id,
      type: row.type,
      name: row.name,
      totalAmount: row.total_amount,
      baseRate: row.base_rate,
      requiresTech: row.requires_tech,
      available: !row.requires_tech // доступна если не требует технологию
    }));
  }

  // Получить точку по типу ресурса
  getByType(resourceType) {
    return query('SELECT * FROM resource_spots WHERE type = ?', [resourceType]);
  }

  // Получить доступные точки (не требуют технологий)
  getAvailable() {
    return query('SELECT * FROM resource_spots WHERE requires_tech IS NULL');
  }

  // Получить точку по ID
  getSpotById(spotId) {
    const results = query('SELECT * FROM resource_spots WHERE id = ?', [spotId]);
    return results.length > 0 ? results[0] : null;
  }

  // Проверить требуется ли технология
  requiresTech(spotId) {
    const spot = this.getSpotById(spotId);
    return spot ? spot.requires_tech : null;
  }
}

// Экспорт singleton
export const resourceSpotsRepo = new ResourceSpotsRepository();
