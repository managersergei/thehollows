# RULES.md — Принятые решения

## Архитектура

### Поток данных
- `data/` → `core/state.js` → `systems/` → `ui/`
- Данные текут в одном направлении
- Системы не импортируют друг друга — данные в state

### Параметры в базе данных
Все игровые параметры (баланс, скорости, лимиты) хранятся ТОЛЬКО в:
- JSON файлах (`data/`)
- IndexedDB (через seed → repositories)

**Хардкод параметров в коде ЗАПРЕЩЁН:**
```javascript
// ❌ ЗАПРЕЩЕНО
const foodPerTick = 0.05;

// ✅ ПРАВИЛЬНО — читать из конфига
const foodPerTick = config.food_per_unit_per_tick;
```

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

## Чистота кода

### Single Responsibility Principle (SRP)
Каждая функция делает ОДНО дело:

```javascript
// ❌ Функция делает два дела
function updateUnits(state) {
  ageUnits(state);
  updateTasks(state);
  updateHealth(state);
}

// ✅ ПРАВИЛЬНО — разбить на отдельные функции
function processAging(state) { ... }
function processTasks(state) { ... }
function processHealth(state) { ... }
```

### Удаление мёртвого кода
Неиспользуемые функции и методы удаляются сразу, не комментируются:

```javascript
// ❌ Оставлять закомментированный код
// function oldFunction() { ... }

// ✅ Удалить сразу
// Если понадобится — восстановим из git
```

### Принцип YAGNI (You Aren't Gonna Need It)
Не добавлять функциональность "на будущее":

```javascript
// ❌ Добавлять "на всякий случай"
// async getByType(resourceType) { ... } — если не используется

// ✅ Добавлять только когда понадобится
// Добавим когда UI попросит фильтр по типу
```

### Fallback значения
Допускаются только в репозиториях для защиты от ошибок:

```javascript
// ✅ ДОПУСТИМО — fallback в репозитории
return {
  tick_rate_ms: tickRateMs ?? 1000,
  start: {
    units: startValues.units ?? 5,
  }
};

// ❌ НЕДОПУСТИМО — hardcoded значение в логике
const foodPerTick = 0.05; // должно быть из конфига!
```

### Работа с базой данных
Системы (`systems/`) работают с данными ТОЛЬКО через репозитории:

```javascript
// ❌ ЗАПРЕЩЕНО в systems/
const db = await import('../database/db-connector.js').then(m => m.getDatabase());
const data = await db.getAll('buildings_catalog');

// ✅ ПРАВИЛЬНО в systems/
import { buildingsRepo } from '../database/repositories/index.js';
const data = await buildingsRepo.getAllBuildings();
```

**Почему:** Это обеспечивает единую точку доступа к данным, упрощает тестирование и поддержку. Все обращения к IndexedDB идут через репозитории.

### Проверка дублирования
При добавлении новой функции:

1. Проверить существующие репозитории — нужная функция может уже быть
2. Проверить другие системы — логика может быть уже реализована
3. Если есть сомнения — спросить перед добавлением

### Проверка импортов
Перед коммитом проверить что все импорты используются:
- Импортированный модуль должен вызываться хотя бы 1 раз
- Мёртвые импорты (неиспользуемые) удалять сразу

## Документация должна проверяться кодом

### Перед релизом фичи
1. Код должен СООТВЕТСТВОВАТЬ документации
2. Если находишь баг — проверь документацию
3. Противоречие между кодом и документацией = баг

### Чеклист для механизмов движения
- [ ] Всегда ли интерполяция? Нет прямой записи в renderX?
- [ ] Что происходит при спавне? renderX инициализируется?
- [ ] Что происходит при достижении цели? Не телепортируем?
- [ ] Состояния юнита: все переходы описаны?
- [ ] movement.js пишет только в targetRenderX/Y, не в renderX/Y напрямую?

### Чеклист для синхронизации (game loop ↔ render loop)
- [ ] Описана ли синхронизация между системами?
- [ ] Есть ли явный флаг/событие для IPC между loops?
- [ ] Нет ли race conditions (двойные проверки)?
- [ ] Совпадают ли пороги (threshold) в movement.js и render-loop.js?
- [ ] Избегаем ли разных source of truth для одного события?
