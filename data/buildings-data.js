// data/buildings-data.js
// Каталог зданий — единый источник правды
// Используется seed.js для заполнения IndexedDB

export const buildingsData = [
  // === ЦЕНТР ===
  {
    id: 'admin_center',
    name: 'Центр управления',
    category: 'center',
    description: 'Управляет поселением и открывает законы',
    cost: { wood: 100 },
    workers: 2,
    buildTime: 50,
    effects: ['unlocks_laws', 'build_radius_1'],
    unlockResearch: null,
    upgrades: ['admin_center_2']
  },
  {
    id: 'shelter',
    name: 'Жильё',
    category: 'center',
    description: 'Увеличивает лимит населения',
    cost: { wood: 30 },
    workers: 0,
    buildTime: 20,
    effects: ['hp_regen_05', 'enables_children'],
    unlockResearch: null,
    upgrades: ['shelter_2']
  },

  // === ХРАНИЛИЩА ===
  {
    id: 'warehouse',
    name: 'Склад',
    category: 'storage',
    description: 'Увеличивает хранилище всех ресурсов',
    cost: { wood: 50, stone: 30 },
    workers: 1,
    buildTime: 30,
    effects: ['storage_food', 'storage_water', 'storage_wood', 'storage_ore', 'storage_coal', 'storage_stone'],
    unlockResearch: null,
    upgrades: ['warehouse_2']
  },

  // === ПРОИЗВОДСТВО ===
  {
    id: 'sawmill',
    name: 'Лесопилка',
    category: 'production',
    description: 'Ускоряет сбор дерева',
    cost: { wood: 40, stone: 20 },
    workers: 2,
    buildTime: 25,
    effects: ['gather_wood'],
    unlockResearch: null,
    upgrades: ['sawmill_2']
  },
  {
    id: 'mine',
    name: 'Шахта',
    category: 'production',
    description: 'Добывает уголь и руду',
    cost: { wood: 50, stone: 40 },
    workers: 3,
    buildTime: 35,
    effects: ['gather_coal', 'gather_ore'],
    unlockResearch: 'mining',
    upgrades: ['mine_2']
  },
  {
    id: 'farm',
    name: 'Ферма',
    category: 'production',
    description: 'Производит еду',
    cost: { wood: 30, stone: 10 },
    workers: 2,
    buildTime: 20,
    effects: ['gather_food'],
    unlockResearch: null,
    upgrades: ['farm_2']
  },
  {
    id: 'quarry',
    name: 'Каменоломня',
    category: 'production',
    description: 'Добывает камень',
    cost: { wood: 40, stone: 20 },
    workers: 2,
    buildTime: 25,
    effects: ['gather_stone'],
    unlockResearch: 'stonework',
    upgrades: ['quarry_2']
  },

  // === СПЕЦИАЛЬНЫЕ ===
  {
    id: 'hunter_house',
    name: 'Дом охотника',
    category: 'special',
    description: 'Обучает охотников',
    cost: { wood: 60 },
    workers: 1,
    buildTime: 30,
    effects: ['unlocks_hunter'],
    unlockResearch: 'hunting',
    upgrades: []
  },
  {
    id: 'career_center',
    name: 'Центр переподготовки',
    category: 'special',
    description: 'Позволяет менять профессию юнитов',
    cost: { wood: 80, stone: 40 },
    workers: 1,
    buildTime: 40,
    effects: ['enables_retraining'],
    unlockResearch: 'training',
    upgrades: []
  },
  {
    id: 'science_center',
    name: 'Научный центр',
    category: 'special',
    description: 'Исследует новые технологии',
    cost: { wood: 100, stone: 50 },
    workers: 2,
    buildTime: 50,
    effects: ['enables_research', 'research_speed_1'],
    unlockResearch: 'science',
    upgrades: ['science_center_2']
  },
  {
    id: 'medpost',
    name: 'Медпункт',
    category: 'special',
    description: 'Лечит раненых',
    cost: { wood: 40, coal: 20 },
    workers: 2,
    buildTime: 30,
    effects: ['healing_2'],
    unlockResearch: null,
    upgrades: ['medpost_2']
  },
  {
    id: 'kitchen',
    name: 'Кухня',
    category: 'special',
    description: 'Улучшает эффективность еды',
    cost: { wood: 30, stone: 10 },
    workers: 1,
    buildTime: 20,
    effects: ['food_eff_125'],
    unlockResearch: 'cooking',
    upgrades: []
  },

  // === ОБОРОНА ===
  {
    id: 'watchtower',
    name: 'Сторожевая башня',
    category: 'defense',
    description: 'Увеличивает радиус обзора',
    cost: { wood: 50, stone: 30 },
    workers: 0,
    buildTime: 25,
    effects: ['vision_2'],
    unlockResearch: null,
    upgrades: ['watchtower_2']
  },
  {
    id: 'barricade',
    name: 'Баррикада',
    category: 'defense',
    description: 'Защита от зомби и замедление',
    cost: { wood: 40, stone: 50 },
    workers: 0,
    buildTime: 30,
    effects: ['defense_20', 'zombie_slow_05'],
    unlockResearch: null,
    upgrades: []
  }
];