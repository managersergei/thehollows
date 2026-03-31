// database/repositories/unit-classes-repo.js
// Репозиторий для работы с классами юнитов.

import { BaseRepository } from './base-repo.js';
import { query } from '../sqlite-connector.js';

export class UnitClassesRepository extends BaseRepository {
  constructor() {
    super('unit_classes');
  }

  // Получить характеристики класса по ID
  getClassStats(classId) {
    const results = query(
      'SELECT max_hp, gathering_rate FROM unit_classes WHERE id = ?',
      [classId]
    );
    return results.length > 0 ? {
      hp: results[0].max_hp,
      gatheringRate: results[0].gathering_rate
    } : null;
  }

  // Получить все классы в формате для unit-factory
  getAllClassesForFactory() {
    const results = query('SELECT * FROM unit_classes');
    const classes = {};
    for (const row of results) {
      classes[row.id] = {
        hp: row.max_hp,
        gatheringRate: row.gathering_rate
      };
    }
    return classes;
  }

  // Получить описание класса
  getDescription(classId) {
    const results = query(
      'SELECT description FROM unit_classes WHERE id = ?',
      [classId]
    );
    return results.length > 0 ? results[0].description : null;
  }

  // Список всех классов
  getAllClassIds() {
    const results = query('SELECT id FROM unit_classes');
    return results.map(r => r.id);
  }
}

// Экспорт singleton
export const unitClassesRepo = new UnitClassesRepository();
