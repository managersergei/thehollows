// utils/constants.js
// Единственный источник строковых констант в проекте.
// Импортируй отсюда — никогда не пиши строки вроде 'idle' напрямую в логике.

export const UNIT_STATUS = {
  IDLE:     'idle',
  WORKING:  'working',
  FIGHTING: 'fighting',
  HEALING:  'healing',
  TRAINING: 'training',
  DEAD:     'dead',
};

export const UNIT_AGE = {
  CHILD:   'child',
  ADULT:   'adult',
  VETERAN: 'veteran',
};

export const UNIT_CLASS = {
  WORKER:   'worker',
  SOLDIER:  'soldier',
  ENGINEER: 'engineer',
  HUNTER:   'hunter',
  FARMER:   'farmer',
};

export const UNIT_SEX = {
  MALE:   'male',
  FEMALE: 'female',
};

export const TASK_TYPE = {
  GATHER:  'gather',
  BUILD:   'build',
  FIGHT:   'fight',
  PATROL:  'patrol',
  HEAL:    'heal',
  TRAIN:   'train',
  IDLE:    'idle',
};

export const RESOURCE_TYPE = {
  FOOD:  'food',
  WATER: 'water',
  WOOD:  'wood',
  ORE:   'ore',
  COAL:  'coal',
};

export const BUILDING_TYPE = {
  SHELTER:        'shelter',
  ADMIN_CENTER:   'admin_center',
  CAREER_CENTER:  'career_center',
  SCIENCE_CENTER: 'science_center',
  SAWMILL:        'sawmill',
  MINE:           'mine',
  WATCHTOWER:     'watchtower',
  MEDPOST:        'medpost',
  PASTURE:        'pasture',
};

export const BUILDING_STATUS = {
  QUEUED:   'queued',
  BUILDING: 'building',
  COMPLETE: 'complete',
};

export const GATHER_STATUS = {
  GOING_WORK:  'going_work',
  STARTING:    'starting',
  WORKING:     'working',
  FINISHING:   'finishing',
  RESTING:     'resting',
};

export const SPOT_STATUS = {
  ACTIVE:   'active',
  DEPLETED: 'depleted',
  LOCKED:   'locked',
};

export const GAME_EVENT = {
  UNIT_DIED:          'unit_died',
  UNIT_BORN:          'unit_born',
  UNIT_AGED:          'unit_aged',
  UNIT_TRAINING_START:'unit_training_start',
  UNIT_TRAINING_COMPLETE: 'unit_training_complete',
  BUILDING_COMPLETE:  'building_complete',
  BUILDING_STARTED:   'building_started',
  WAVE_START:         'wave_start',
  WAVE_END:           'wave_end',
  ZOMBIE_DIED:        'zombie_died',
  HAPPINESS_CHANGED:  'happiness_changed',
  TECH_RESEARCHED:    'tech_researched',
  LAW_ENACTED:        'law_enacted',
  LEADER_DEPARTED:    'leader_departed',
  LEADER_RETURNED:    'leader_returned',
  GAME_OVER:          'game_over',
};

// Статус обучения юнита
export const TRAINING_STATUS = {
  NONE:       'none',       // Не обучается
  EN_ROUTE:   'en_route',   // Идёт в центр карьеры
  TRAINING:   'training',   // Обучается
  COMPLETE:   'complete',   // Обучение завершено
};

// Типы добычи (какой ресурс может добывать класс)
export const GATHERING_TYPE = {
  WOOD:      'wood',      // Дерево
  ORE:       'ore',       // Руда
  COAL:      'coal',      // Уголь
  WATER:     'water',     // Вода
  FOOD_HUNT: 'food_hunt', // Еда через охоту/рыбалку
  FOOD_GATHER: 'food_gather', // Еда через собирательство
};

export const ACTION = {
  ASSIGN_TASK:      'assign_task',
  UNASSIGN_TASK:    'unassign_task',
  START_BUILDING:   'start_building',
  CANCEL_BUILDING:  'cancel_building',
  SEND_TO_FIGHT:    'send_to_fight',
  ENACT_LAW:        'enact_law',
  START_RESEARCH:   'start_research',
  SEND_LEADER:      'send_leader',
  ASSIGN_HOUSING:   'assign_housing',
  PAN_CAMERA:       'pan_camera',
};

export const LOG_LEVEL = {
  DEBUG: 0,
  INFO:  1,
  WARN:  2,
  ERROR: 3,
};
