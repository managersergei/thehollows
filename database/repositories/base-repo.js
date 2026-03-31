// database/repositories/base-repo.js
// Базовый класс для всех репозиториев.
// Общие методы работы с базой данных.

import { query, execute } from '../sqlite-connector.js';

export class BaseRepository {
  constructor(tableName) {
    this.tableName = tableName;
  }

  // Найти одну запись по ID
  findById(id) {
    const results = query(`SELECT * FROM ${this.tableName} WHERE id = ?`, [id]);
    return results.length > 0 ? results[0] : null;
  }

  // Найти все записи
  findAll() {
    return query(`SELECT * FROM ${this.tableName}`);
  }

  // Найти записи по условию
  findWhere(conditions, params = []) {
    const whereClause = Object.keys(conditions)
      .map(key => `${key} = ?`)
      .join(' AND ');
    return query(`SELECT * FROM ${this.tableName} WHERE ${whereClause}`, params);
  }

  // Количество записей
  count() {
    const results = query(`SELECT COUNT(*) as count FROM ${this.tableName}`);
    return results.length > 0 ? results[0].count : 0;
  }
}
