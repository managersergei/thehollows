// database/repositories/config-repo.js
// Репозиторий для работы с конфигурацией игры.

import { BaseRepository } from './base-repo.js';
import { query } from '../sqlite-connector.js';

export class ConfigRepository extends BaseRepository {
  constructor() {
    super('config');
  }

  // Получить числовое значение по ключу
  getNumber(key) {
    const results = query('SELECT value FROM config WHERE key = ?', [key]);
    return results.length > 0 ? results[0].value : null;
  }

  // Получить текстовое значение по ключу (для JSON, массивов)
  getText(key) {
    const results = query('SELECT value_text FROM config WHERE key = ?', [key]);
    return results.length > 0 ? results[0].value_text : null;
  }

  // Получить значение как массив
  getArray(key) {
    const text = this.getText(key);
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  // Получить значение как объект
  getObject(key) {
    const text = this.getText(key);
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  // Получить все значения одной категории
  getByCategory(category) {
    return query('SELECT * FROM config WHERE category = ?', [category]);
  }

  // Получить стартовые значения (start_*)
  getStartValues() {
    const results = query("SELECT * FROM config WHERE key LIKE 'start_%'");
    const startValues = {};
    for (const row of results) {
      const key = row.key.replace('start_', '');
      startValues[key] = row.value;
    }
    return startValues;
  }

  // Получить лимиты хранилищ (storage_*)
  getStorageLimits() {
    const results = query("SELECT * FROM config WHERE key LIKE 'storage_%'");
    const limits = {};
    for (const row of results) {
      const key = row.key.replace('storage_', '');
      limits[key] = row.value;
    }
    return limits;
  }

  // Получить настройки волн
  getWavesConfig() {
    const keys = [
      'waves_first_wave_min_ticks',
      'waves_first_wave_max_ticks',
      'waves_interval_min_ticks',
      'waves_interval_max_ticks',
      'waves_scaling_factor'
    ];
    const config = {};
    for (const key of keys) {
      config[key.replace('waves_', '')] = this.getNumber(key);
    }
    return config;
  }

  // Получить настройки счастья
  getHappinessConfig() {
    return {
      min: this.getNumber('happiness_min'),
      max: this.getNumber('happiness_max'),
      penaltyThreshold: this.getNumber('happiness_penalty_threshold'),
      productionPenalty: this.getNumber('happiness_production_penalty'),
      birthChancePenalty: this.getNumber('happiness_birth_chance_penalty')
    };
  }

  // Получить настройки старения
  getAgingConfig() {
    return {
      childTicks: this.getNumber('aging_child_ticks'),
      adultTicks: this.getNumber('aging_adult_ticks'),
      veteranTicks: this.getNumber('aging_veteran_ticks'),
      veteranMultiplier: this.getNumber('veteran_multiplier')
    };
  }

  // Получить полный конфиг для инициализации state
  getFullConfig() {
    const startValues = this.getStartValues();
    const storageLimits = this.getStorageLimits();
    const waves = this.getWavesConfig();
    const happiness = this.getHappinessConfig();
    const aging = this.getAgingConfig();

    return {
      tick_rate_ms: this.getNumber('tick_rate_ms'),
      auto_save_ticks: this.getNumber('auto_save_ticks'),
      speed_multipliers: this.getArray('speed_multipliers'),
      
      // Булевы и строковые значения
      dev_mode: this.getNumber('dev_mode') === 1,
      log_level: this.getText('log_level') || 'info',
      
      start: {
        units: startValues.units,
        food: startValues.food,
        water: startValues.water,
        wood: startValues.wood,
        ore: startValues.ore,
        coal: startValues.coal,
        happiness: startValues.happiness
      },
      
      storage_defaults: storageLimits,
      aging,
      waves,
      happiness,
      
      leader: {
        hp: this.getNumber('leader_hp'),
        base_encounter_chance: this.getNumber('leader_base_encounter_chance'),
        travel_ticks_per_location: this.getNumber('leader_travel_ticks_per_location')
      }
    };
  }
}

// Экспорт singleton
export const configRepo = new ConfigRepository();
