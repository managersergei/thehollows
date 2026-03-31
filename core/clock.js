// core/clock.js
// Управляет игровым временем: deltaMs, пауза, множитель скорости.
// Отделён от loop.js чтобы пауза и ускорение не трогали логику цикла.

export class GameClock {
  constructor(config) {
    this._tickRateMs      = config.tick_rate_ms;
    this._speedMultipliers = config.speed_multipliers; // [1, 2, 4]
    this._speedIndex      = 0;   // текущий индекс в массиве множителей
    this._paused          = false;
    this._lastTickAt      = null; // timestamp последнего тика
  }

  // ── Геттеры ────────────────────────────────────────────

  get tickRateMs() {
    return Math.floor(this._tickRateMs / this.speedMultiplier);
  }

  get speedMultiplier() {
    return this._speedMultipliers[this._speedIndex];
  }

  get paused() {
    return this._paused;
  }

  // Реальное время прошедшее с прошлого тика (мс).
  // Передаётся в каждую систему для плавных расчётов.
  get deltaMs() {
    if (this._lastTickAt === null) return this._tickRateMs;
    return Date.now() - this._lastTickAt;
  }

  // ── Управление ─────────────────────────────────────────

  pause() {
    this._paused = true;
  }

  resume() {
    this._paused = false;
    this._lastTickAt = Date.now();
  }

  togglePause() {
    if (this._paused) this.resume();
    else this.pause();
  }

  // Переключить скорость: 1x → 2x → 4x → 1x → ...
  cycleSpeed() {
    this._speedIndex = (this._speedIndex + 1) % this._speedMultipliers.length;
    return this.speedMultiplier;
  }

  // Установить конкретную скорость (1, 2 или 4)
  setSpeed(multiplier) {
    const idx = this._speedMultipliers.indexOf(multiplier);
    if (idx !== -1) this._speedIndex = idx;
  }

  // Вызывается loop.js в начале каждого тика
  markTick() {
    this._lastTickAt = Date.now();
  }
}
