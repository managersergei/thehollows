// ui/hud/resources-panel.js
// Панель ресурсов: еда, вода, дерево, руда, уголь.

const RESOURCE_KEYS = ['food', 'water', 'wood', 'ore', 'coal'];

// Обновляет панель ресурсов
export function updateResourcesPanel(state, elements) {
  for (const key of RESOURCE_KEYS) {
    if (elements[key]) {
      const resource = state.resources[key];
      elements[key].textContent = `${Math.floor(resource.amount)}/${resource.max}`;
    }
  }
}
