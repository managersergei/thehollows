// ui/hud/happiness-panel.js
// Панель счастья.

const MAX_HAPPINESS = 100;

// Обновляет панель счастья
export function updateHappinessPanel(state, elements) {
  if (elements.happiness) {
    elements.happiness.textContent = `${Math.floor(state.happiness)}/${MAX_HAPPINESS}`;
  }
}
