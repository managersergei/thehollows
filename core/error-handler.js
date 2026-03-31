// core/error-handler.js
// Централизованный обработчик ошибок
// Перехватывает глобальные ошибки и rejection promises

import { log } from '../utils/logger.js';

export function setupErrorHandler() {
  // Ошибки JavaScript
  window.onerror = (message, source, line, col, error) => {
    log.error('global', `Ошибка: ${message} (строка ${line})`);
    if (error?.stack) {
      log.error('global', error.stack);
    }
    return false; // разрешаем браузеру показать стандартную ошибку
  };

  // Необработанные promise rejections
  window.onunhandledrejection = (event) => {
    log.error('promise', `Unhandled rejection: ${event.reason}`);
  };

  log.info('error-handler', 'Централизованный обработчик ошибок включён');
}

// Для отладки в Node.js (если запускать через node)
if (typeof process !== 'undefined') {
  process.on('uncaughtException', (err) => {
    console.error('[global]', err.message);
    process.exit(1);
  });

  process.on('unhandledRejection', (reason) => {
    console.error('[promise]', reason);
  });
}