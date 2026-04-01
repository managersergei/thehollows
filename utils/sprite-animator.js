// utils/sprite-animator.js
// Анимация спрайтов для юнитов — аналог bloggame SpriteAnimator.js
// Используется для плавной анимации walk/idle состояний юнитов.

import { log } from './logger.js';

/**
 * SpriteAnimator — анимация из отдельных PNG файлов
 * Загружает все кадры заранее и переключает их по времени или расстоянию.
 */
export class SpriteAnimator {
  /**
   * @param {Object} config — конфиг с states {walk: {frames, fps}, idle: {frames, fps}}
   */
  constructor(config) {
    this.states = config.states || {};
    
    // Загруженные изображения для каждого состояния
    this.frames = {};
    
    // Текущее состояние
    this.currentState = null;
    this.currentFrameIndex = 0;
    
    // Таймер для анимации (по времени)
    this.accumulator = 0;
    this.frameTime = 0;
    
    // Аккумулятор для анимации по расстоянию
    this.distanceAccumulator = 0;
    
    // Загружен ли полностью
    this.loaded = false;
  }

  /**
   * Статический метод — загружает все изображения заранее
   * @param {Object} config — конфиг с states
   * @returns {Promise<SpriteAnimator>} — резолвится когда все загружены
   */
  static async preload(config) {
    const animator = new SpriteAnimator(config);
    const loadPromises = [];
    
    // Загружаем все кадры для каждого состояния
    for (const [stateName, stateConfig] of Object.entries(config.states)) {
      animator.frames[stateName] = [];
      
      for (const framePath of stateConfig.frames) {
        const promise = new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            log.debug('sprite-animator', `Загружен кадр: ${framePath}`);
            resolve(img);
          };
          img.onerror = () => {
            log.warn('sprite-animator', `Не удалось загрузить: ${framePath}`);
            resolve(null);
          };
          img.src = framePath;
        });
        loadPromises.push(promise.then(img => animator.frames[stateName].push(img)));
      }
    }
    
    await Promise.all(loadPromises);
    animator.loaded = true;
    log.info('sprite-animator', 'Аниматор загружен');
    return animator;
  }

  /**
   * Установить состояние анимации
   * @param {string} name — имя состояния ('walk' или 'idle')
   */
  setState(name) {
    const state = this.states[name];
    if (!state) {
      log.warn('sprite-animator', `Состояние "${name}" не найдено`);
      return;
    }

    // Если состояние уже активно — не сбрасываем ничего
    if (this.currentState === name) return;

    this.currentState = name;
    // Не сбрасываем currentFrameIndex — продолжаем с текущего кадра
    this.accumulator = 0;
    this.frameTime = 1 / state.fps;
    log.debug('sprite-animator', `Переключено на состояние: ${name}`);
  }

  /**
   * Обновить анимацию по времени (вызывать каждый кадр)
   * @param {number} dt — delta time в миллисекундах
   */
  update(dt) {
    if (!this.currentState) return;

    const state = this.states[this.currentState];
    if (!state) return;

    // Накапливаем время
    this.accumulator += dt / 1000;

    // Переключаем фрейм когда накопится достаточно времени
    while (this.accumulator >= this.frameTime) {
      this.accumulator -= this.frameTime;
      this.currentFrameIndex = (this.currentFrameIndex + 1) % state.frames.length;
    }
  }

  /**
   * Анимация по пройденному расстоянию (для синхронизации с движением)
   * @param {number} pixels - пройденное расстояние в пикселях
   */
  updateByDistance(pixels) {
    if (!this.currentState) return;

    const state = this.states[this.currentState];
    if (!state) return;

    // Накапливаем расстояние
    this.distanceAccumulator += pixels;

    // Сколько пикселей на один кадр (по умолчанию TILE_SIZE / 4 = 16)
    const pixelsPerFrame = state.pixelsPerFrame || 16;

    // Переключаем фрейм когда накопится достаточно расстояния
    while (this.distanceAccumulator >= pixelsPerFrame) {
      this.distanceAccumulator -= pixelsPerFrame;
      this.currentFrameIndex = (this.currentFrameIndex + 1) % state.frames.length;
    }
  }

  /**
   * Отрисовать текущий кадр
   * @param {CanvasRenderingContext2D} ctx — canvas context
   * @param {number} x — позиция X
   * @param {number} y — позиция Y
   * @param {Object} options — {scaleX, width, height}
   */
  draw(ctx, x, y, options = {}) {
    if (!this.currentState) return;

    const frames = this.frames[this.currentState];
    if (!frames || !frames.length) return;

    const currentFrame = frames[this.currentFrameIndex];
    if (!currentFrame) return;

    const scaleX = options.scaleX || 1;
    const width = options.width || 64;
    const height = options.height || 64;

    // Флип через translate + scale
    if (scaleX === -1) {
      ctx.save();
      ctx.translate(x + width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(currentFrame, 0, 0, width, height);
      ctx.restore();
    } else {
      ctx.drawImage(currentFrame, x, y, width, height);
    }
  }

  /**
   * Получить текущее состояние
   * @returns {string|null}
   */
  getCurrentState() {
    return this.currentState;
  }

  /**
   * Проверить загружен ли аниматор
   * @returns {boolean}
   */
  isLoaded() {
    return this.loaded;
  }
}

/**
 * Конфигурация анимаций по умолчанию для разных классов юнитов
 */
export const UNIT_ANIMATIONS = {
  worker: {
    states: {
      walk: {
        frames: [
          './assets/images/units/worker_walk_1.png',
          './assets/images/units/worker_walk_2.png',
          './assets/images/units/worker_walk_3.png',
          './assets/images/units/worker_walk_4.png'
        ],
        fps: 10,
        pixelsPerFrame: 16
      },
      idle: {
        frames: [
          './assets/images/units/worker_idle_1.png',
          './assets/images/units/worker_idle_2.png',
          './assets/images/units/worker_idle_3.png',
          './assets/images/units/worker_idle_4.png'
        ],
        fps: 6,
        pixelsPerFrame: 16
      }
    }
  },
  soldier: {
    states: {
      walk: {
        frames: [
          './assets/images/units/soldier_walk_1.png',
          './assets/images/units/soldier_walk_2.png',
          './assets/images/units/soldier_walk_3.png',
          './assets/images/units/soldier_walk_4.png'
        ],
        fps: 10,
        pixelsPerFrame: 16
      },
      idle: {
        frames: [
          './assets/images/units/soldier_idle_1.png',
          './assets/images/units/soldier_idle_2.png',
          './assets/images/units/soldier_idle_3.png',
          './assets/images/units/soldier_idle_4.png'
        ],
        fps: 6,
        pixelsPerFrame: 16
      }
    }
  },
  // Fallback для остальных классов — использует базовый villager
  default: {
    states: {
      walk: {
        frames: [
          './assets/images/units/villager_walk_1.png',
          './assets/images/units/villager_walk_2.png',
          './assets/images/units/villager_walk_3.png',
          './assets/images/units/villager_walk_4.png'
        ],
        fps: 10,
        pixelsPerFrame: 16
      },
      idle: {
        frames: [
          './assets/images/units/villager_idle_1.png',
          './assets/images/units/villager_idle_2.png',
          './assets/images/units/villager_idle_3.png',
          './assets/images/units/villager_idle_4.png'
        ],
        fps: 6,
        pixelsPerFrame: 16
      }
    }
  }
};

/**
 * Получить конфиг анимации для класса юнита
 * @param {string} unitClass — класс юнита ('worker', 'soldier', etc)
 * @returns {Object} конфиг анимации
 */
export function getAnimationConfig(unitClass) {
  return UNIT_ANIMATIONS[unitClass] || UNIT_ANIMATIONS.default;
}