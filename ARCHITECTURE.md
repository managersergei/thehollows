# The Hollows — Architecture

## Что это

Документ описывает правила проекта. Если ты открыл этот файл через месяц и не помнишь почему что-то устроено именно так — ответ здесь. Правила не произвольны — каждое решает конкретную проблему.

---

## Структура папок

```
the-hollows/
├── main.js               ← точка входа: загрузить данные, запустить loop
├── ARCHITECTURE.md       ← этот файл
│
├── core/                 ← движок (время, цикл, состояние, ввод)
│   ├── clock.js          ← deltaMs, пауза, множитель скорости
│   ├── loop.js           ← setInterval, порядок вызова систем
│   ├── state.js          ← единый gameState + createInitialState()
│   ├── input-queue.js    ← очередь действий игрока
│   ├── time-manager.js   ← обновление игрового времени (дни, часы, минуты) ✅
│   ├── unit-factory.js   ← создание юнитов (единая точка спавна) ✅
│   └── validator.js      ← проверка конфигов при старте
│
├── systems/              ← логика игры (только читают и пишут gameState)
│   ├── units.js          ← жизненный цикл, задачи, классы ✅ (Фаза 1)
│   ├── resources.js      ← добыча, потребление, лимиты ✅ (Фаза 2)
│   ├── buildings.js      ← очередь строительства, эффекты (Фаза 2)
│   ├── population.js     ← пары, рождаемость, дети (Фаза 3)
│   ├── waves.js          ← таймер волн, зомби, бой (Фаза 3)
│   ├── happiness.js      ← триггеры счастья, последствия (Фаза 3)
│   ├── laws.js           ← принятие законов, эффекты (Фаза 4)
│   ├── technologies.js   ← дерево технологий (Фаза 4)
│   └── leader.js         ← разведка, карта мира (Фаза 4)
│
├── events/               ← два разных механизма событий
│   ├── events.json      ← нарративные скрипты (JSON)
│   ├── scripts.js        ← нарративные триггеры (однократные)
│   └── game-events.js    ← pub/sub для игровых событий
│
├── data/                 ← JSON с параметрами (никакой логики)
│   ├── config.json       ← глобальные числа игры ✅
│   ├── resource-spots.json ← точки ресурсов, скорость добычи ✅
│   ├── units-data.json    ← характеристики юнитов по классам ✅
│   ├── buildings.json    ← стоимость, время, эффекты (Фаза 2)
│   ├── waves.json        ← состав волн по номерам (Фаза 3)
│   ├── happiness-triggers.json (Фаза 3)
│   ├── technologies.json (Фаза 4)
│   └── laws.json (Фаза 4)
│
├── ui/                   ← только читает gameState, никогда не пишет
│   ├── renderer.js       ← dirty-check, делегирование (Фаза 1)
│   ├── hud/              ← модульная панель HUD ✅ (Фаза 1)
│   │   ├── index.js      ← главный модуль, вызывает остальные
│   │   ├── time-panel.js       ← день и время (HH:MM)
│   │   ├── resources-panel.js   ← еда, вода, дерево, руда, уголь
│   │   ├── happiness-panel.js  ← счастье
│   │   ├── units-panel.js      ← Alive/Total
│   │   └── speed-panel.js      ← скорость игры
│   ├── dev-overlay.js    ← таблица state по клавише D (Фаза 1)
│   ├── map/
│   │   ├── settlement.js ← локальная карта поселения (Фаза 2)
│   │   └── world.js      ← карта мира при зум-ауте (Фаза 2)
│   └── panels/           ← создаются только когда hud/ > 200 строк
│
└── utils/                ← чистые функции, без состояния
    ├── constants.js      ← UNIT_STATUS, TASK_TYPE и другие enum-объекты ✅
    ├── math.js           ← clamp, randomBetween, chance, lerp, round ✅
    ├── time-format.js    ← форматирование времени для UI (HH:MM) ✅
    ├── combat.js         ← адаптер к боевому коду The Hollows (Фаза 3)
    ├── logger.js         ← уровни логов с форматированием ✅
    └── save.js           ← сериализация / восстановление gameState ✅

├── database/              ← SQLite база данных (sql.js in-memory)
│   ├── sqlite-connector.js ← подключение, query, execute
│   ├── schema.sql        ← схема таблиц
│   ├── migrations.js     ← проверка схемы и данных
│   ├── seed.js           ← конвертация JSON → SQLite
│   └── repositories/    ← паттерн Repository
│       ├── base-repo.js          ← базовые CRUD операции
│       ├── config-repo.js        ← доступ к config таблицам
│       ├── unit-classes-repo.js  ← характеристики юнитов
│       ├── resource-spots-repo.js ← точки ресурсов
│       └── game-events-repo.js   ← нарративные события
```

---

## Инициализация gameState

### Почему это важно

ES модули выполняются в момент импорта (до вызова функций). Поэтому `gameState` должен быть:
- Импортирован во всех файлах которые его используют
- Инициализирован ДО первого использования

### Порядок в main.js

```javascript
// 1. Импортировать gameState (он будет пустым объектом {})
import { gameState, initState } from './core/state.js';

// 2. Загрузить данные
const data = await loadAllData();

// 3. Инициализировать state (теперь gameState заполнен)
initState(data.config);

// 4. Теперь все функции могут использовать gameState
spawnStartingUnits(gameState);
updateHUD(gameState, 1);
```

### Главное правило

**Любой файл который использует gameState — должен его импортировать.** Это касается и main.js.

### Почему gameState начинается с {}

В `core/state.js`:
```javascript
export let gameState = {}; // не null!
```

Это позволяет импортировать `gameState` без ошибки "is not defined". При вызове `initState()` объект заполняется правильными данными.

---

## Железные правила

### 0. Events используют unit-factory.js

В отличие от систем между собой, `events/` может импортировать функции из `core/unit-factory.js`:

```javascript
// events/scripts.js — допустимо
import { createUnit } from '../core/unit-factory.js';
```

Это нужно для нарративных скриптов которые должны создавать юнитов.

### 1. Один поток данных

```
data/ → core/state → systems/ → ui/
```

Данные текут в одном направлении. Никаких обратных стрелок.

- `systems/` читают конфиги из `data/` один раз при старте
- `systems/` читают и пишут только `gameState`
- `ui/` только читает `gameState`
- Действия игрока идут через `core/input-queue.js`, не напрямую в state

### 2. Системы не знают друг о друге

Ни один файл из `systems/` не импортирует другой файл из `systems/`.

```javascript
// ЗАПРЕЩЕНО
import { getUnit } from './units.js'; // в файле waves.js

// ПРАВИЛЬНО
const unit = gameState.units.find(u => u.id === id); // читать из state
```

Если системе нужны данные другой системы — они уже в `gameState`. Если нет — добавь их туда.

### 3. Два типа событий не смешиваются

**`events/scripts.js`** — нарративные триггеры:
- Однократные (флаг `done: true` после выполнения)
- Проверяют условие каждый тик
- Данные из `data/events.json`
- Примеры: инженер из леса, первый зомби, разблокировка интерфейса

**`events/game-events.js`** — игровые события:
- Pub/sub между системами
- Многократные
- Примеры: смерть юнита, завершение строительства, рождение ребёнка

### 4. UI никогда не пишет в state

```javascript
// ЗАПРЕЩЕНО в любом файле ui/
gameState.happiness = 50;

// ПРАВИЛЬНО: действие через очередь
inputQueue.enqueue({ type: ACTION.ASSIGN_TASK, unitId, task });
```

### 5. JSON создаётся вместе с системой

Файл `data/waves.json` создаётся в тот же день что `systems/waves.js`. Не раньше. Структура данных становится ясна только когда пишешь логику.

### 6. Никаких магических строк

```javascript
// ЗАПРЕЩЕНО
unit.status = 'idle';
unit.task = 'gather_wood';

// ПРАВИЛЬНО
import { UNIT_STATUS, TASK_TYPE } from '../utils/constants.js';
unit.status = UNIT_STATUS.IDLE;
unit.task = TASK_TYPE.GATHER;
```

### 7. Спавн юнитов — только через unit-factory

Все места где создаются юниты должны использовать `core/unit-factory.js`:
- `systems/units.js` — для стартовых и обычных юнитов
- `events/scripts.js` — для нарративных скриптов

```javascript
import { createUnit } from '../core/unit-factory.js';
const unit = createUnit(state, UNIT_CLASS.WORKER, UNIT_SEX.MALE, UNIT_AGE.ADULT);
```

---

## Порядок систем в тике

`loop.js` вызывает системы строго в этом порядке каждый тик:

```
1. input-queue    ← применить действия игрока (атомарно, до всего)
2. time-manager   ← обновить игровое время (день, час, минута)
3. resources      ← добыча и потребление
4. units          ← старение, задачи, лечение
5. buildings      ← строительство, таймеры
6. population     ← пары, рождаемость
7. waves          ← таймер волн, бой
8. happiness      ← подсчёт и последствия
9. scripts        ← проверка нарративных триггеров
10. renderer      ← перерисовка если dirty === true
```

Порядок не произвольный. `resources` идёт до `units` потому что юниты должны работать с уже обновлёнными ресурсами. `happiness` идёт после всего потому что считается на основе результатов всех систем.

---

## Структура JSON файлов

### Правило: Валидатор всегда соответствует JSON

При создании нового JSON файла нужно:
1. Описать структуру в этом разделе
2. Создать валидатор в `core/validator.js`
3. Структура в валидаторе должна ТОЧНО соответствовать JSON

---

### data/config.json — Глобальные настройки

```json
{
  "tick_rate_ms": 1000,
  "speed_multipliers": [1, 2, 4],
  "start": {
    "units": 5,
    "food": 20,
    "water": 20,
    "wood": 15,
    "ore": 0,
    "coal": 0,
    "happiness": 70
  },
  "storage_defaults": { ... },
  "aging": { ... },
  "gathering": { ... },
  "happiness": { ... },
  "population": { ... },
  "waves": { ... },
  "leader": { ... },
  "auto_save_ticks": 300
}
```

Валидация: `validateConfig()` в `core/validator.js`

---

### data/units-data.json — Характеристики юнитов

```json
{
  "classes": {
    "worker":   { "hp": 100, "gatheringRate": 1.0 },
    "soldier":  { "hp": 120, "gatheringRate": 0.8 },
    "engineer": { "hp": 80,  "gatheringRate": 0.5 },
    "hunter":   { "hp": 100, "gatheringRate": 1.3 },
    "farmer":   { "hp": 100, "gatheringRate": 0.7 }
  },
  "defaults": {
    "maxHpMultiplier": 1.0
  }
}
```

Валидация: `validateUnitsData()` в `core/validator.js`

---

### data/resource-spots.json — Точки ресурсов

```json
{
  "spots": [
    {
      "id": "forest_north",
      "type": "wood",
      "name": "Лес к северу",
      "totalAmount": 500,
      "baseRate": 1,
      "available": true,
      "requiresTech": null
    }
  ]
}
```

Валидация: частично в `systems/resources.js` при инициализации

---

## Как добавлять новые системы

1. Создать `systems/новая-система.js`
2. Создать `data/новая-система.json` (если нужны параметры)
3. Описать структуру JSON в секции "Структура JSON файлов"
4. Создать валидатор в `core/validator.js`
5. Добавить вызов в `core/loop.js` в правильном месте по порядку
6. Импортировать только `gameState`, `constants`, `utils`
7. Обновить этот документ

---

## Как добавлять новые HUD панели

1. Создать `ui/hud/новая-панель.js`
2. Экспортировать функцию `updateПанельPanel(state, elements)`
3. Импортировать в `ui/hud/index.js`
4. Вызвать в функции `updateHUD()`

```javascript
// ui/hud/new-panel.js
export function updateNewPanel(state, elements) {
  if (elements.newElement) {
    elements.newElement.textContent = state.newData;
  }
}
```

---

## Что делать с The Hollows combat

Существующий боевой код живёт в `utils/combat.js` как адаптер:

```javascript
// utils/combat.js — снаружи простой интерфейс
export function resolveCombat(attacker, defender) {
  // внутри — существующий код The Hollows
}
```

`systems/waves.js` и `systems/leader.js` вызывают только `resolveCombat()`. Если решишь переписать бой — меняешь только `combat.js`, системы не трогаешь.

---

## Сохранения

`utils/save.js` делается в Фазе 2, не в конце. Причина: нужно уметь сохранить состояние при баге и воспроизвести его. Без этого дебаггинг сложных ситуаций (волна 7, умер опытный, счастье не упало) невозможен.

```javascript
save()  // JSON.stringify(gameState) → localStorage
load()  // parse + validate + restore
```

---

## Dev-инструменты

`ui/dev-overlay.js` — таблица текущего `gameState` поверх игры. Включается клавишей `D`. Отключается через `config.json { "dev_mode": false }` в релизе.

`utils/logger.js` — уровни `debug / info / warn / error`. Формат: `[тик 342] [happiness] -10: unit_07 died`. Уровень настраивается в `config.json`.

---

## База данных SQLite

### Зачем

SQLite используется для хранения **статичных данных** (конфиги, характеристики, события) в in-memory базе. Это упрощает:
- Управление зависимостями — данные в таблицах, не разбросаны по JSON
- Расширение — добавление новых параметров без изменения структуры JSON
- Быстрый доступ — SELECT запросы быстрее чем JSON.parse()

### Стек

- **sql.js** — порт SQLite на JavaScript (работает в браузере)
- **Паттерн Repository** — абстракция над SQL запросами
- **npm** — управление зависимостями

### Установка

```bash
npm install sql.js
```

sql.js загружается как ESM модуль через динамический импорт:
```javascript
const initSqlJs = (await import('sql.js')).default;
const SQL = await initSqlJs({
  locateFile: file => `/node_modules/sql.js/dist/${file}`
});
```

WASM файлы автоматически загружаются из `node_modules/sql.js/dist/`.

### Структура таблиц

#### config — глобальные параметры игры
```sql
CREATE TABLE config (
    key TEXT PRIMARY KEY,
    value REAL,           -- числовые значения
    value_text TEXT,      -- для JSON, массивов, строк
    category TEXT         -- 'time', 'gameplay', 'resources', 'population'
);
```

#### unit_classes — характеристики юнитов
```sql
CREATE TABLE unit_classes (
    id TEXT PRIMARY KEY,
    max_hp REAL,
    gathering_rate REAL,
    description TEXT
);
```

#### resource_spots — шаблоны точек ресурсов
```sql
CREATE TABLE resource_spots (
    id TEXT PRIMARY KEY,
    type TEXT,            -- 'wood', 'food', 'water', 'ore', 'coal'
    name TEXT,
    total_amount INTEGER,
    base_rate REAL,
    requires_tech TEXT    -- NULL если не требует технологию
);
```

#### game_events — нарративные скрипты
```sql
CREATE TABLE game_events (
    id TEXT PRIMARY KEY,
    description TEXT,
    active INTEGER,       -- 0/1
    once INTEGER,         -- однократное событие
    
    condition_type TEXT,  -- 'resource_gte', 'unit_count_gte'
    condition_key TEXT,   -- для resource_gte: 'resource'
    condition_value REAL, -- порог
    
    action_type TEXT,     -- 'spawn_unit', 'unlock_ui'
    action_params TEXT    -- JSON с параметрами
);
```

### Логика seed.js

При заполнении БД используются два типа ключей:

**1. Ключи верхнего уровня** (в JSON — вне вложенных объектов):
- `tick_rate_ms` → ищется как `config.tick_rate_ms`
- Ключ в БД: `tick_rate_ms`

**2. Вложенные пути** (в JSON — внутри объектов):
- `aging.child_ticks` → ищется как `config.aging.child_ticks`
- Ключ в БД: `aging.child_ticks`

⚠️ **ВАЖНО: Использовать `.` как разделитель, не `_`!**
- ❌ Неправильно: `path.split('_')` (ищет `config.t.i.c.k...`)
- ✅ Правильно: `path.includes('.') ? split('.') : obj[path]`

#### Пример конфига

```javascript
// data/config.json
{
  "tick_rate_ms": 1000,           // верхний уровень
  "aging": {
    "child_ticks": 200            // вложенный
  }
}

// seed.js
getNestedValue(config, 'tick_rate_ms')      // → 1000
getNestedValue(config, 'aging.child_ticks') // → 200
```

#### categories и numericKeys

Для каждого ключа указывается категория в объекте `categories` и добавляется в массив `numericKeys`. Это нужно для итерации при seed:

```javascript
const categories = {
  tick_rate_ms: 'time',
  'aging.child_ticks': 'population',
  // ...
};

const numericKeys = [
  'tick_rate_ms',
  'aging.child_ticks',
  // ...
];
```

При добавлении нового параметра в config.json:
1. Добавить ключ в `categories` с правильной категорией
2. Добавить ключ в `numericKeys`
3. Использовать `.` для вложенных, без разделителя для верхнего уровня

### Как работает

```
main.js
  ├── loadJSON()           ← загрузка из JSON файлов
  ├── initDatabase()       ← создание in-memory SQLite
  ├── seedDatabase()       ← конвертация JSON → SQLite
  ├── runMigrations()      ← проверка схемы
  └── loadFromSQLite()     ← чтение данных через repositories
```

### Как добавить новый репозиторий

1. Создать `database/repositories/новый-репо.js`
2. Унаследовать от `BaseRepository`
3. Экспортировать singleton
4. Импортировать в `database/repositories/index.js`

```javascript
// database/repositories/example-repo.js
import { BaseRepository } from './base-repo.js';

export class ExampleRepository extends BaseRepository {
  constructor() {
    super('example_table');
  }

  getSomething(id) {
    return this.findById(id);
  }
}

export const exampleRepo = new ExampleRepository();
```

### Как добавить новую таблицу

1. Добавить `CREATE TABLE` в `database/schema.sql`
2. Добавить `seed` функцию в `database/seed.js`
3. Создать репозиторий
4. Обновить `main.js` для вызова seed

### Откат к JSON (fallback)

Если SQLite не работает, игра может читать напрямую из JSON (для отладки):
```javascript
if (data.events && data.events.length > 0) {
  loadScripts(data.events);
} else {
  loadScripts(jsonData.events || []);
}
```

### Важно

- **gameState НЕ хранится в SQLite** — это in-memory объект
- **Сохранения** — JSON в localStorage (пока), потом можно мигрировать на SQLite
- **Динамические данные** (юниты, ресурсы) — всегда в gameState
