// data/config-data.js
// Все игровые параметры — единый источник правды
// Используется seed.js для заполнения IndexedDB

export const configData = {
  // Время и скорость
  tick_rate_ms: 1000,
  speed_multipliers: [1, 2, 4],
  auto_save_ticks: 300,

  // Стартовые значения
  start: {
    units: 5,
    food: 20,
    water: 20,
    wood: 15,
    ore: 0,
    coal: 0,
    happiness: 70
  },

  // Лимиты хранилищ
  storage_defaults: {
    food: 50,
    water: 50,
    wood: 100,
    ore: 60,
    coal: 60
  },

  // Старение юнитов (в тиках)
  aging: {
    child_ticks: 200,
    adult_ticks: 600,
    veteran_ticks: 400
  },

  veteran_multiplier: 1.5,

  // Потребление ресурсов (на юнита за тик)
  food_per_unit_per_tick: 0.05,
  water_per_unit_per_tick: 0.04,

  // Параметры сбора ресурсов
  gathering: {
    base_rate: 1,
    veteran_multiplier: 1.5,
    transition_ticks: 1
  },

  // Параметры счастья
  happiness: {
    min: 0,
    max: 100,
    penalty_threshold: 20,
    production_penalty: 0.5,
    birth_chance_penalty: 0.5
  },

  // Параметры популяции
  population: {
    base_birth_chance_per_tick: 0.001,
    ticks_together_multiplier: 0.0005,
    max_birth_chance: 0.05
  },

  // Параметры волн
  waves: {
    first_wave_min_ticks: 60,
    first_wave_max_ticks: 120,
    interval_min_ticks: 80,
    interval_max_ticks: 160,
    scaling_factor: 1.3
  },

  // Параметры лидера
  leader: {
    hp: 100,
    base_encounter_chance: 0.3,
    travel_ticks_per_location: 20
  },

  // Параметры брождения юнитов
  wandering: {
    enabled: true,
    minSteps: 3,
    maxSteps: 6,
    waitDurationMin: 2000,
    waitDurationMax: 4000,
    maxDistanceFromCenter: 10,
    speed: 80
  },

  // Режим разработки
  dev_mode: true,
  log_level: 'debug'
};