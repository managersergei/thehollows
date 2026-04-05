// utils/logger.js
// Централизованное логгирование с уровнями и форматированием.
// Формат: [тик 342] [система] сообщение
// Уровень задаётся в config-data.js → IndexedDB → log_level

import { LOG_LEVEL } from './constants.js';

let currentLevel = LOG_LEVEL.DEBUG;
let currentTick  = 0;

// Вызывается из core/loop.js каждый тик
export function setTick(tick) {
  currentTick = tick;
}

// Вызывается из main.js после загрузки конфига
export function setLevel(levelName) {
  const level = LOG_LEVEL[levelName?.toUpperCase()];
  if (level !== undefined) currentLevel = level;
}

function format(system, message) {
  return `[тик ${currentTick}] [${system}] ${message}`;
}

export const log = {
  debug(system, message) {
    if (currentLevel <= LOG_LEVEL.DEBUG) {
      console.debug(format(system, message));
    }
  },

  info(system, message) {
    if (currentLevel <= LOG_LEVEL.INFO) {
      console.info(format(system, message));
    }
  },

  warn(system, message) {
    if (currentLevel <= LOG_LEVEL.WARN) {
      console.warn(format(system, message));
    }
  },

  error(system, message) {
    if (currentLevel <= LOG_LEVEL.ERROR) {
      console.error(format(system, message));
    }
  },
};

// Пример использования:
// log.info('happiness', '-10: unit_07 умер в бою');
// log.debug('resources', 'wood +1.5 (veteran worker_03)');
// log.warn('waves', 'следующая волна через 5 тиков');
