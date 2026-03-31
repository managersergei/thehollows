# RULES.md — Принятые решения

## Архитектура

### Поток данных
- `data/` → `core/state.js` → `systems/` → `ui/`
- Данные текут в одном направлении
- Системы не импортируют друг друга — данные в state

### События
- `gameEvents.js` — pub/sub для связи систем (многократные)
- `scripts.js` — нарративные триггеры (однократные)
- НЕ смешивать!

## Именование

### Файлы
- snake_case: `clock.js`, `game-events.js`
- JSON: `config.json`, `events.json`

### Классы
- UpperCamelCase: `GameClock`, `GameLoop`, `GameEventBus`

### Функции/переменные
- camelCase: `createInitialState`, `gameState`

## Обработка ошибок

### Централизованный подход
- Все ошибки логируются через `logger.js`
- `error-handler.js` перехватывает глобальные

### Что логировать
- DEBUG: отладочная информация
- INFO: важные события (старт, спавн, волна)
- WARN: потенциальные проблемы
- ERROR: критические ошибки

## State Management

### Почему mutable (пока)
- Простота отладки
- JavaScript-native
- Перейти на `immer` при усложнении

### Что в state
- Единственный источник правды
- UI только читает — не пишет

## Тестирование

### Базовая стратегия
- unit tests для core/utils функций
- node-based (не browser)
- Запускать перед коммитом

## Запуск игры

### Обязательно через HTTP сервер
ES модули не работают через `file://` — нужен локальный сервер.

```bash
npm start     # запускает сервер на http://localhost:8080
npm run dev   # запускает и открывает браузер автоматически
```

## UI и State

### UI НЕ импортирует gameState напрямую
Модули в `ui/` получают state как параметр функций, а не через import.

```javascript
// ПРАВИЛЬНО — ui/hud.js
export function updateHUD(state) {
  state.resources.food.amount; // используем переданный параметр
}

// НЕПРАВИЛЬНО — ui/hud.js
import { gameState } from '../core/state.js'; // ЗАПРЕЩЕНО!
function updateHUD() {
  gameState.resources.food.amount; // использует глобальную переменную
}
```

**Почему:** ES модули выполняются при импорте, ДО вызова main(). Если ui/ импортирует gameState — он будет null в момент загрузки.
