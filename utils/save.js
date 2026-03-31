// utils/save.js
// Сохранение и загрузка gameState.
// Сделано в Фазе 2 (не в конце) чтобы воспроизводить баги.
// Сохраняет в localStorage под ключом 'the-hollows-save'.

import { log } from './logger.js';

const SAVE_KEY     = 'the-hollows-save';
const SAVE_VERSION = 1; // увеличивай при изменении структуры gameState

export function save(gameState) {
  try {
    const payload = {
      version:   SAVE_VERSION,
      savedAt:   Date.now(),
      gameState: gameState,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    log.info('save', `Сохранено на тике ${gameState.tick}`);
    return true;
  } catch (err) {
    log.error('save', `Ошибка сохранения: ${err.message}`);
    return false;
  }
}

export function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      log.info('save', 'Сохранение не найдено');
      return null;
    }

    const payload = JSON.parse(raw);

    if (payload.version !== SAVE_VERSION) {
      log.warn('save', `Версия сохранения ${payload.version} != текущей ${SAVE_VERSION}. Сброс.`);
      deleteSave();
      return null;
    }

    // Валидировать загруженные данные
    if (!validateState(payload.gameState)) {
      log.error('save', 'Валидация не пройдена');
      deleteSave();
      return null;
    }

    log.info('save', `Загружено сохранение с тика ${payload.gameState.tick}`);
    return payload.gameState;

  } catch (err) {
    log.error('save', `Ошибка загрузки: ${err.message}`);
    return null;
  }
}

// Минимальная валидация state при загрузке
function validateState(state) {
  if (!state) return false;
  
  const required = ['tick', 'resources', 'units', 'dirty', 'happiness'];
  
  for (const field of required) {
    if (!(field in state)) {
      log.error('save', `Отсутствует поле ${field} в сохранении`);
      return false;
    }
  }
  
  if (typeof state.tick !== 'number') {
    log.error('save', 'tick должен быть числом');
    return false;
  }
  
  // Пересчитать nextUnitId чтобы избежать дублирования ID
  recalcNextUnitId(state);
  
  return true;
}

// Пересчёт nextUnitId при загрузке сохранения
// ID юнитов формата "unit_001" — берём максимальный номер и +1
function recalcNextUnitId(state) {
  if (!state.units || state.units.length === 0) {
    state.nextUnitId = 0;
    return;
  }
  
  const maxId = Math.max(...state.units.map(u => {
    const parts = u.id.split('_');
    const num = parseInt(parts[parts.length - 1], 10);
    return isNaN(num) ? 0 : num;
  }));
  
  state.nextUnitId = maxId + 1;
  log.debug('save', `nextUnitId пересчитан: ${state.nextUnitId}`);
}

export function deleteSave() {
  localStorage.removeItem(SAVE_KEY);
  log.info('save', 'Сохранение удалено');
}

export function hasSave() {
  return localStorage.getItem(SAVE_KEY) !== null;
}

// Экспорт состояния в файл (для передачи бага разработчику)
export function exportToFile(gameState) {
  const json    = JSON.stringify({ version: SAVE_VERSION, gameState }, null, 2);
  const blob    = new Blob([json], { type: 'application/json' });
  const url     = URL.createObjectURL(blob);
  const a       = document.createElement('a');
  a.href        = url;
  a.download    = `hollows-tick-${gameState.tick}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
