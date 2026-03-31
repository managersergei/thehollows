// core/time-manager.js
// Управление игровым временем: дни, часы, минуты.
// Вынесено из loop.js для соблюдения Single Responsibility.

export function updateGameTime(state) {
  state.time.minute += 1;
  if (state.time.minute >= 60) {
    state.time.minute = 0;
    state.time.hour += 1;
  }
  if (state.time.hour >= 24) {
    state.time.hour = 0;
    state.time.day += 1;
  }
}
