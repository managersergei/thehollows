-- database/schema.sql
-- Схема фундаментальных таблиц базы данных The Hollows.
-- Эти данные загружаются при старте и НЕ меняются во время игры.

-- ═══════════════════════════════════════════════════════════════
-- CONFIG — глобальные параметры игры
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS config (
    key         TEXT PRIMARY KEY,  -- 'tick_rate_ms', 'start_units', etc.
    value       REAL,              -- числовое значение
    value_text  TEXT,              -- для массивов, объектов, строк
    category    TEXT               -- 'time', 'gameplay', 'resources', 'population'
);

-- ═══════════════════════════════════════════════════════════════
-- UNIT_CLASSES — характеристики классов юнитов
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS unit_classes (
    id            TEXT PRIMARY KEY,  -- 'worker', 'soldier', 'engineer', 'hunter', 'farmer'
    max_hp        REAL NOT NULL,
    gathering_rate REAL NOT NULL,
    description   TEXT
);

-- ═══════════════════════════════════════════════════════════════
-- RESOURCE_SPOTS — шаблоны точек ресурсов
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS resource_spots (
    id            TEXT PRIMARY KEY,   -- 'forest_north', 'river_east', etc.
    type          TEXT NOT NULL,      -- 'wood', 'food', 'water', 'ore', 'coal'
    name          TEXT NOT NULL,
    total_amount  INTEGER NOT NULL,
    base_rate     REAL NOT NULL,
    requires_tech TEXT                 -- NULL если не требует технологию
);

-- ═══════════════════════════════════════════════════════════════
-- GAME_EVENTS — нарративные скрипты и события
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS game_events (
    id              TEXT PRIMARY KEY,  -- 'engineer_from_forest', etc.
    description     TEXT,
    active          INTEGER DEFAULT 1,  -- 0 = выключено, 1 = активно
    once            INTEGER DEFAULT 0, -- 0 = повторяющееся, 1 = однократное
    
    -- Условие
    condition_type  TEXT,              -- 'resource_gte', 'unit_count_gte', 'tick_gte'
    condition_key   TEXT,              -- для resource_gte: 'resource', для остальных NULL
    condition_value REAL,              -- пороговое значение
    
    -- Действие
    action_type     TEXT,              -- 'spawn_unit', 'unlock_ui', 'show_message'
    action_params   TEXT               -- JSON: { unitClass: 'engineer' } или { panel: 'buildingPanelUnlocked' }
);

-- ═══════════════════════════════════════════════════════════════
-- BUILDINGS — справочник зданий
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS buildings (
    id              TEXT PRIMARY KEY,  -- 'shelter', 'admin_center', 'workshop'
    name            TEXT NOT NULL,
    description     TEXT,
    
    -- Стоимость (JSON: { wood: 10, ore: 5 })
    cost            TEXT,
    
    -- Строительство
    build_time      INTEGER NOT NULL,  -- тики
    build_cost      TEXT,               -- дополнительные ресурсы
    
    -- Характеристики
    capacity        INTEGER DEFAULT 0,  -- вместимость юнитов
    effects         TEXT,               -- JSON: { happiness: 5, production: 1.2 }
    
    -- Требования
    requires_tech   TEXT,
    requires_laws   TEXT
);

-- ═══════════════════════════════════════════════════════════════
-- TECHNOLOGIES — дерево технологий
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS technologies (
    id              TEXT PRIMARY KEY,  -- 'mining', 'coal_mining', 'construction'
    name            TEXT NOT NULL,
    description     TEXT,
    
    -- Требования
    requires_tech   TEXT,              -- ID технологии которая нужна前置
    cost            TEXT,              -- JSON: { research_points: 100 }
    research_time   INTEGER,           -- тики
    
    -- Эффекты
    effects         TEXT,              -- JSON: { unlocks: ['mine_west'], bonus: 1.5 }
    
    tier            INTEGER DEFAULT 1  -- уровень в дереве
);

-- ═══════════════════════════════════════════════════════════════
-- HAPPINESS_TRIGGERS — триггеры счастья
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS happiness_triggers (
    id              TEXT PRIMARY KEY,  -- 'no_food', 'happy_marriage', 'zombie_attack'
    description     TEXT,
    
    -- Условие активации
    condition_type  TEXT,              -- 'resource_zero', 'unit_count', 'event'
    condition_key   TEXT,              -- 'food', 'water', etc.
    condition_value REAL,              -- порог
    
    -- Эффект
    value           REAL NOT NULL,     -- изменение счастья (+/-)
    duration_ticks  INTEGER,           -- сколько тиков действует (NULL = постоянно)
    is_positive     INTEGER DEFAULT 0  -- 0 = штраф, 1 = бонус
);

-- ═══════════════════════════════════════════════════════════════
-- ENEMY_TEMPLATES — шаблоны противников (зомби)
-- ═══════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS enemy_templates (
    id              TEXT PRIMARY KEY,  -- 'zombie_basic', 'zombie_fast', 'zombie_tank'
    name            TEXT NOT NULL,
    
    -- Характеристики
    hp              REAL NOT NULL,
    damage          REAL NOT NULL,
    speed           REAL DEFAULT 1.0,
    
    -- Бой
    armor           REAL DEFAULT 0,
    reflect_chance  REAL DEFAULT 0.1
);

-- ═══════════════════════════════════════════════════════════════
-- Вспомогательные индексы
-- ═══════════════════════════════════════════════════════════════
CREATE INDEX IF NOT EXISTS idx_game_events_active ON game_events(active);
CREATE INDEX IF NOT EXISTS idx_resource_spots_type ON resource_spots(type);
CREATE INDEX IF NOT EXISTS idx_technologies_tier ON technologies(tier);
CREATE INDEX IF NOT EXISTS idx_enemy_templates_hp ON enemy_templates(hp);
