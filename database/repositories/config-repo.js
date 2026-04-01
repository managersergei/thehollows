// database/repositories/config-repo.js
// Репозиторий для работы с конфигурацией игры.

import { getDatabase } from '../db-connector.js';

/**
 * @typedef {Object} ConfigEntry
 * @property {string} key
 * @property {number|null} value
 * @property {string|null} valueText
 * @property {string} category
 */

export class ConfigRepository {
  constructor() {
    /** @type {string} */
    this.storeName = 'config';
  }

  /** @returns {Promise<IDBDatabase>} */
  get db() {
    return getDatabase();
  }

  /**
   * Получить числовое значение по ключу
   * @param {string} key
   * @returns {Promise<number|null>}
   */
  async getNumber(key) {
    const entry = await this.db.get(this.storeName, key);
    return entry?.value ?? null;
  }

  /**
   * Получить текстовое значение по ключу
   * @param {string} key
   * @returns {Promise<string|null>}
   */
  async getText(key) {
    const entry = await this.db.get(this.storeName, key);
    return entry?.valueText ?? null;
  }

  /**
   * Получить значение как массив
   * @param {string} key
   * @returns {Promise<any[]|null>}
   */
  async getArray(key) {
    const text = await this.getText(key);
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  /**
   * Получить значение как объект
   * @param {string} key
   * @returns {Promise<Object|null>}
   */
  async getObject(key) {
    const text = await this.getText(key);
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  /**
   * Получить все значения одной категории
   * @param {string} category
   * @returns {Promise<ConfigEntry[]>}
   */
  async getByCategory(category) {
    const all = await this.db.getAll(this.storeName);
    return all.filter(e => e.category === category);
  }

  /**
   * Получить стартовые значения (start_*)
   * @returns {Promise<Object>}
   */
  async getStartValues() {
    const all = await this.db.getAll(this.storeName);
    const startValues = {};
    for (const entry of all) {
      if (entry.key.startsWith('start_')) {
        const key = entry.key.replace('start_', '');
        startValues[key] = entry.value;
      }
    }
    return startValues;
  }

  /**
   * Получить лимиты хранилищ (storage_*)
   * @returns {Promise<Object>}
   */
  async getStorageLimits() {
    const all = await this.db.getAll(this.storeName);
    const limits = {};
    for (const entry of all) {
      if (entry.key.startsWith('storage_')) {
        const key = entry.key.replace('storage_', '');
        limits[key] = entry.value;
      }
    }
    return limits;
  }

  /**
   * Получить настройки волн
   * @returns {Promise<Object>}
   */
  async getWavesConfig() {
    const keys = [
      'waves_first_wave_min_ticks',
      'waves_first_wave_max_ticks',
      'waves_interval_min_ticks',
      'waves_interval_max_ticks',
      'waves_scaling_factor'
    ];
    const config = {};
    for (const key of keys) {
      const value = await this.getNumber(key);
      config[key.replace('waves_', '')] = value;
    }
    return config;
  }

  /**
   * Получить настройки счастья
   * @returns {Promise<Object>}
   */
  async getHappinessConfig() {
    const [min, max, penaltyThreshold, productionPenalty, birthChancePenalty] = await Promise.all([
      this.getNumber('happiness_min'),
      this.getNumber('happiness_max'),
      this.getNumber('happiness_penalty_threshold'),
      this.getNumber('happiness_production_penalty'),
      this.getNumber('happiness_birth_chance_penalty')
    ]);
    return { min, max, penaltyThreshold, productionPenalty, birthChancePenalty };
  }

  /**
   * Получить настройки старения
   * @returns {Promise<Object>}
   */
  async getAgingConfig() {
    const [childTicks, adultTicks, veteranTicks, veteranMultiplier] = await Promise.all([
      this.getNumber('aging.child_ticks'),
      this.getNumber('aging.adult_ticks'),
      this.getNumber('aging.veteran_ticks'),
      this.getNumber('veteran_multiplier')
    ]);
    return { childTicks, adultTicks, veteranTicks, veteranMultiplier };
  }

  /**
   * Получить полный конфиг для инициализации state
   * @returns {Promise<Object>}
   */
  async getFullConfig() {
    const [startValues, storageLimits, waves, happiness, aging, tickRateMs, autoSaveTicks, speedMultipliers, devMode, logLevel, leaderHp, leaderEncounter, leaderTravel, wandering] = await Promise.all([
      this.getStartValues(),
      this.getStorageLimits(),
      this.getWavesConfig(),
      this.getHappinessConfig(),
      this.getAgingConfig(),
      this.getNumber('tick_rate_ms'),
      this.getNumber('auto_save_ticks'),
      this.getArray('speed_multipliers'),
      this.getNumber('dev_mode'),
      this.getText('log_level'),
      this.getNumber('leader_hp'),
      this.getNumber('leader_base_encounter_chance'),
      this.getNumber('leader_travel_ticks_per_location'),
      this.getObject('wandering')
    ]);

    return {
      tick_rate_ms: tickRateMs ?? 1000,
      auto_save_ticks: autoSaveTicks ?? 300,
      speed_multipliers: speedMultipliers ?? [1, 2, 4],
      dev_mode: devMode === 1,
      log_level: logLevel || 'info',
      start: {
        units: startValues.units ?? 5,
        food: startValues.food ?? 20,
        water: startValues.water ?? 20,
        wood: startValues.wood ?? 15,
        ore: startValues.ore ?? 0,
        coal: startValues.coal ?? 0,
        happiness: startValues.happiness ?? 70
      },
      storage_defaults: storageLimits ?? { food: 50, water: 50, wood: 100, ore: 60, coal: 60 },
      aging: aging ?? { childTicks: 200, adultTicks: 600, veteranTicks: 400, veteranMultiplier: 1.5 },
      waves: waves ?? { first_wave_min_ticks: 60, first_wave_max_ticks: 120 },
      happiness: happiness ?? { min: 0, max: 100, penaltyThreshold: 20, productionPenalty: 0.5, birthChancePenalty: 0.5 },
      leader: {
        hp: leaderHp ?? 100,
        base_encounter_chance: leaderEncounter ?? 0.3,
        travel_ticks_per_location: leaderTravel ?? 20
      },
      wandering: wandering ?? { enabled: true, speed: 80, minSteps: 3, maxSteps: 6, waitDurationMin: 2000, waitDurationMax: 4000, maxDistanceFromCenter: 10 }
    };
  }
}

export const configRepo = new ConfigRepository();
