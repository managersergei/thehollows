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
│   ├── tile-map.js       ← изометрические преобразования координат ✅
│   ├── camera.js         ← управление камерой для навигации по карте ✅
│   └── validator.js      ← проверка конфигов при старте
│
├── systems/              ← логика игры (только читают и пишут gameState)
│   ├── units.js          ← жизненный цикл, старение, задачи ✅ (Фаза 1-3)
│   ├── training.js       ← обучение юнитов, переклассификация ✅ (Фаза 3)
│   ├── resources.js      ← добыча, потребление, лимиты ✅ (Фаза 2)
│   ├── movement.js       ← брождение юнитов, патфайндинг ✅ (Фаза 1-3)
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
│   ├── map.json          ← параметры карты (тайлы, изометрия) ✅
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
│   ├── map/              ← изометрическая карта (v2)
│   │   ├── index.js      ← точка входа
│   │   └── renderer.js   ← Canvas-based рендеринг карты
│   └── panels/           ← создаются только когда hud/ > 200 строк
│
└── utils/                ← чистые функции, без состояния
    ├── constants.js      ← UNIT_STATUS, TASK_TYPE и другие enum-объекты ✅
    ├── unit-helpers.js   ← вспомогательные функции для работы с юнитами ✅
    ├── math.js           ← clamp, randomBetween, chance, lerp, round ✅
    ├── time-format.js    ← форматирование времени для UI (HH:MM) ✅
    ├── combat.js         ← адаптер к боевому коду The Hollows (Фаза 3)
    ├── logger.js         ← уровни логов с форматированием ✅
    └── save.js           ← сериализация / восстановление gameState ✅

├── database/              ← IndexedDB база данных (idb)
│   ├── db-connector.js   ← подключение, openDB
│   ├── seed.js           ← конвертация JSON → IndexedDB
│   └── repositories/     ← паттерн Repository (async/await)
│       ├── index.js              ← экспорт всех репозиториев
│       ├── config-repo.js       ← доступ к config
│       ├── unit-classes-repo.js ← характеристики юнитов
│       ├── resource-spots-repo.js← точки ресурсов
│       ├── game-events-repo.js  ← нарративные события
│       └── buildings-repo.js    ← здания, улучшения, требования ✅ (Фаза 2)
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

### 8. Параметры — в БД, не в код

Все игровые параметры определяются в JSON → IndexedDB:
- Баланс (урон, здоровье, скорость добычи)
- Лимиты (максимум юнитов, хранилища)
- Тайминги (длительность строительства, волн)

Код читает из репозиториев:
```javascript
// В systems/resources.js
const rate = gatheringConfig.base_rate; // из БД
const hp = unit.maxHp; // из unit-classes-repo
```

**Исключение:** Fallback значения в репозиториях для защиты от ошибок.

### 9. Systems работают с данными ТОЛЬКО через репозитории

Системы (`systems/`) НЕ должны напрямую обращаться к IndexedDB:

```javascript
// ❌ ЗАПРЕЩЕНО в systems/
const db = await import('../database/db-connector.js').then(m => m.getDatabase());
const data = await db.getAll('buildings_catalog');

// ✅ ПРАВИЛЬНО в systems/
import { buildingsRepo } from '../database/repositories/index.js';
const data = await buildingsRepo.getAllBuildings();
```

**Почему:** Единая точка доступа к данным, упрощает тестирование и поддержку. см. также RULES.md раздел "Чистота кода" → "Работа с базой данных"

### 10. Валидаторы — зеркало хранилищ

Перед использованием репозитория проверь:
1. Какие таблицы созданы в `db-connector.js`
2. Какие функции экспортирует `validator.js`
3. Если репозиторий вызывает `validateXxx()` — функция должна существовать

**Пример ошибки:**
```javascript
// buildings-repo.js импортирует:
import { validateBuilding } from '../../core/validator.js';

// Но validateBuilding не существует в validator.js
// Результат: SyntaxError, модуль не загружается, IndexedDB не инициализируется
```

**Проверка перед созданием репозитория:**
- [ ] Функция `validateXxx` существует в `validator.js`?
- [ ] Таблица `'xxx'` создана в `db-connector.js`?

---

## Порядок систем в тике

`loop.js` вызывает системы строго в этом порядке каждый тик:

```
1. input-queue    ← применить действия игрока (атомарно, до всего)
2. time-manager   ← обновить игровое время (день, час, минута)
3. resources      ← добыча и потребление
4. units          ← старение, задачи, лечение
5. training       ← обучение юнитов, переклассификация
6. movement       ← брождение юнитов, патфайндинг ✅
7. buildings      ← строительство, таймеры
8. population     ← пары, рождаемость
9. waves          ← таймер волн, бой
10. happiness     ← подсчёт и последствия
11. scripts       ← проверка нарративных триггеров
12. hud           ← обновление панелей
```

Порядок не произвольный. `resources` идёт до `units` потому что юниты должны работать с уже обновлёнными ресурсами. `happiness` идёт после всего потому что считается на основе результатов всех систем.

---

## Пауза и игровой цикл

### Что происходит на паузе

Когда `clock.paused === true`:
- `_schedule()` не вызывает `_tick()`
- Системы НЕ обновляются
- Игровое время НЕ меняется
- HUD НЕ обновляется

### UI-взаимодействия на паузе

Некоторые UI-взаимодействия должны работать на паузе (камера, меню):
- Обработчики событий в `main.js` работают напрямую
- `handleArrowKey()` вызывает `renderMap()` напрямую после изменения камеры

### Рендеринг карты

Карта рендерится в **двух местах**:
1. `core/camera.js` → `handleArrowKey()` → `renderMap()` — для навигации на паузе
2. В будущем: `loop.js` будет вызывать `renderMap()` при `dirty === true` для других изменений

Это позволяет камере работать независимо от игрового цикла.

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

### Валидаторы для Building System (v2)

Функции в `core/validator.js` для валидации данных зданий:

#### validateBuilding(building)
Проверяет здание перед добавлением в IndexedDB:
- `id` — обязательно, строка
- `x`, `y` — обязательно, число
- `name`, `category` — опционально, строка

#### validateBuildingSpot(spot)
Проверяет место постройки:
- `id` — обязательно, строка
- `x`, `y` — обязательно, число
- `type`, `buildingId` — опционально, строка

#### validateBuildingUpgrade(upgrade)
Проверяет улучшение здания:
- `id` — обязательно, строка
- `buildingId` — опционально, строка
- `tier` — обязательно, число
- `effects` — опционально, массив

#### validateBuildingUpgradeRequirement(req)
Проверяет требование улучшения:
- `id` — обязательно, строка
- `upgradeId`, `type`, `resource` — опционально, строка
- `amount` — обязательно, число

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

## База данных IndexedDB

### Зачем

IndexedDB используется для хранения **статичных данных** (конфиги, характеристики, события) в in-memory базе. Это упрощает:
- Управление зависимостями — данные в objectStore, не разбросаны по JSON
- Расширение — добавление новых параметров без изменения структуры JSON
- Быстрый доступ — Promise-based API быстрее чем JSON.parse()

### Стек

- **idb** — минималистичный IndexedDB wrapper (68M+ downloads/month, ~2KB)
- **Паттерн Repository** — абстракция над IndexedDB запросами
- **npm** — управление зависимостями

### Установка

```bash
npm install idb
```

idb загружается как ESM модуль:
```javascript
import { openDB } from 'idb';

const db = await openDB('the-hollows', 1, {
  upgrade(database) {
    // Создаём stores при первой инициализации
    database.createObjectStore('config', { keyPath: 'key' });
    database.createObjectStore('unitClasses', { keyPath: 'id' });
  }
});
```

В отличие от SQLite, IndexedDB **не требует WASM** и работает везде.

### Как работает

```
main.js
  ├── loadJSON()           ← загрузка из JSON файлов
  ├── initDatabase()       ← создание IndexedDB (openDB)
  ├── seedDatabase()       ← конвертация JSON → IndexedDB
  └── loadFromIndexedDB()  ← чтение данных через repositories (async/await)
```

### Структура хранилищ (Object Stores)

#### config — глобальные параметры игры
```javascript
{
  key: 'tick_rate_ms',     // PRIMARY KEY
  value: 1000,             // числовое значение
  valueText: null,         // для JSON, массивов, строк
  category: 'time'         // 'time', 'gameplay', 'resources', 'population'
}
```

#### unitClasses — характеристики юнитов
```javascript
{
  id: 'worker',            // PRIMARY KEY
  maxHp: 100,
  gatheringRate: 1.0,
  description: 'Рабочий — базовый класс...'
}
```

#### resourceSpots — шаблоны точек ресурсов
```javascript
{
  id: 'forest_north',     // PRIMARY KEY
  type: 'wood',
  name: 'Лес к северу',
  totalAmount: 500,
  baseRate: 1,
  requiresTech: null
}
```

#### gameEvents — нарративные скрипты
```javascript
{
  id: 'engineer_from_forest',  // PRIMARY KEY
  description: 'Инженер из леса',
  active: 1,                   // 0 = выключено, 1 = активно
  once: 1,                     // 0 = повторяющееся, 1 = однократное
  
  conditionType: 'resource_gte',
  conditionKey: 'wood',
  conditionValue: 10,
  
  actionType: 'spawn_unit',
  actionParams: '{"class": "engineer"}'
}
```

#### buildings_catalog — справочник зданий (v2)
```javascript
{
  id: 'admin_center',        // PRIMARY KEY
  name: 'Центр управления',
  category: 'center',
  description: 'Управляет поселением...',
  cost: { wood: 100 },
  workers: 2,
  buildTime: 50,
  effects: ['unlocks_laws'],
  unlockResearch: null,
  upgrades: ['admin_center_2']
}
```

#### building_spots — места для построек (v2)
```javascript
{
  id: 'spot_01',              // PRIMARY KEY
  x: 10,
  y: 20,
  type: 'buildable',         // 'buildable', 'occupied'
  buildingId: null
}
```

#### building_upgrades — улучшения зданий (v2)
```javascript
{
  id: 'admin_center_2',      // PRIMARY KEY
  buildingId: 'admin_center',
  tier: 2,
  effects: ['unlocks_laws_2', 'build_radius_2']
}
```

#### building_upgrade_requirements — требования улучшений (v2)
```javascript
{
  id: 'req_01',              // PRIMARY KEY
  upgradeId: 'admin_center_2',
  type: 'resource',          // 'resource', 'building', 'tech'
  resource: 'wood',
  amount: 200
}
```

### Чеклист при добавлении нового хранилища

При добавлении нового objectStore в IndexedDB:

- [ ] Добавить `createObjectStore` в `db-connector.js` в функции `initDatabase()`
- [ ] Добавить seed функцию в `database/seed.js` (если нужно заполнить данными)
- [ ] Создать репозиторий в `database/repositories/`
- [ ] **Добавить валидаторы в `core/validator.js`** (если репозиторий использует `validateXxx`)
- [ ] Обновить этот документ в секции "Структура хранилищ"
- [ ] Обновить структуру папок в начале документа

### Как добавить новый репозиторий

1. Создать `database/repositories/новый-репо.js`
2. Наследовать базовый класс или использовать idb напрямую
3. Экспортировать singleton
4. Импортировать в `database/repositories/index.js`

```javascript
// database/repositories/example-repo.js
import { getDatabase } from '../db-connector.js';

export class ExampleRepository {
  constructor() {
    this.storeName = 'example';
  }

  async getById(id) {
    return getDatabase().get(this.storeName, id);
  }

  async getAll() {
    return getDatabase().getAll(this.storeName);
  }

  async put(item) {
    return getDatabase().put(this.storeName, item);
  }
}

export const exampleRepo = new ExampleRepository();
```

### Как добавить новое хранилище

1. Добавить `createObjectStore` в `db-connector.js` в функции `initDatabase()`
2. Добавить seed функцию в `database/seed.js`
3. Создать репозиторий
4. Обновить `main.js` для вызова seed

### Важно

- **gameState НЕ хранится в IndexedDB** — это in-memory объект
- **Сохранения** — JSON в localStorage (пока)
- **Динамические данные** (юниты, ресурсы) — всегда в gameState
- **Все методы репозиториев async** — используй await при вызове
- **Нет WASM** — IndexedDB работает во всех браузерах из коробки

---

## Запуск игры

### Обязательно через Vite

ES модули не работают через `file://` — нужен сборщик.

```bash
npm run dev   # dev сервер на http://localhost:8080
npm run build # production сборка в dist/
```

Vite автоматически:
- Резолвит npm зависимости (idb, etc.)
- Обрабатывает ES модули
- Запускает dev сервер с HMR

---

## Устранение проблем с загрузкой

### Симптом: бесконечная загрузка (чёрный экран)

Если страница бесконечно загружается и ничего не отображается:

#### 1. Проверь консоль браузера

Открой DevTools (F12 или Cmd+Opt+I) и посмотри вкладку Console. Ищи ошибки:
- `ERR_CONNECTION_REFUSED` — сервер не запущен
- `Failed to fetch` — проблема с загрузкой модулей
- `SyntaxError` — ошибка в коде

#### 2. Проверь работает ли Vite

В терминале должно быть:
```
VITE v5.x.x  ready in XXX ms
➜  Local:   http://localhost:8080/
```

Если Vite не запущен — запусти:
```bash
npm run dev
```

#### 3. Проблема с COOP/COEP заголовками (Safari)

Если в `vite.config.js` есть заголовки:
```javascript
headers: {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}
```

**Это блокирует ES Modules в Safari!** Удали их:
```javascript
server: {
  port: 8080,
  open: false,
  host: true
  // БЕЗ headers!
}
```

#### 4. Проблема с порядком инициализации

В `main.js` порядок важен:

```javascript
// ❌ НЕПРАВИЛЬНО — карта не инициализирована при спавне юнитов
spawnStartingUnits(gameState);
initTileMap(mapConfig);

// ✅ ПРАВИЛЬНО — карта инициализирована ДО спавна
initTileMap(mapConfig);
spawnStartingUnits(gameState);
```

#### 5. Проверь импорты tileToScreen

Если используешь `tileToScreen()` из `core/tile-map.js`:
- Убедись что `initTileMap()` уже вызван
- Используй try/catch для защиты от неинициализированной карты:
```javascript
try {
  const config = getTileConfig();
  if (config) {
    const { screenX, screenY } = tileToScreen(x, y);
  }
} catch (e) {
  // карта ещё не готова
}
```

#### 6. Проверь IndexedDB

Если ошибка в `database/db-connector.js`:
- Проверь что все таблицы созданы
- Проверь валидаторы в `core/validator.js`

### Быстрая диагностика

1. Открой http://localhost:8080/ — работает?
2. Проверь консоль на ошибки
3. Проверь терминал Vite — есть ошибки?
4. Попробуй другой браузер (Firefox)

---

## Структура юнита в gameState

Юнит — это объект в массиве `gameState.units`. Создаётся через `core/unit-factory.js`.

```javascript
{
  id: 'unit_001',           // уникальный ID
  class: 'worker',           // UNIT_CLASS
  sex: 'male',               // UNIT_SEX
  age: 'adult',              // UNIT_AGE
  status: 'idle',            // UNIT_STATUS
  task: null,                // текущая задача
  
  hp: 100,                   // текущее здоровье
  maxHp: 100,                // максимальное здоровье
  buildingId: null,          // ID здания (если работает внутри)
  
  ageTicks: 0,               // счётчик тиков для старения
  training: null,            // { targetClass, ticksLeft, status }
  
  gathering: {
    spotId: null,            // ID точки ресурсов
    rate: 1.0,               // скорость добычи
  },
  
  x: 10,                     // координата на карте (tile)
  y: 10,                     // координата на карте (tile)
}
```

### Позиционирование юнитов

При создании юнит получает **свободные** координаты рядом с центром карты:
- Функция `getRandomPositionNearCenter()` в `core/unit-factory.js`
- Использует `config.map.centerX/Y` из `data/map.json`
- Offset расчитывается на основе `visibleRadius`
- Проверяет занятые позиции (Set с координатами "x,y")
- До 10 попыток найти свободное место, затем fallback к центрам

### Рендеринг юнитов на карте

`ui/map/renderer.js`:
1. Загружает спрайт `assets/images/units/villager.png`
2. После отрисовки тайлов — отрисовывает юнитов
3. Юниты сортируются по `(x + y)` для изометрической глубины
4. Мёртвые юниты (`UNIT_STATUS.DEAD`) не рисуются
5. Использует `renderX/renderY` для плавного движения

```javascript
// ui/map/renderer.js
function renderUnits(mapOffsetX, mapOffsetY, config) {
  // Сортировка для изометрического порядка
  const sortedUnits = [...gameState.units].sort((a, b) => {
    return (a.x + a.y) - (b.x + b.y);
  });
  
  for (const unit of sortedUnits) {
    if (unit.status === UNIT_STATUS.DEAD) continue;
    // Используем renderX/renderY для плавного отображения
    const drawX = unit.renderX ?? unit.x * tileSize;
    const drawY = unit.renderY ?? unit.y * tileSize;
    // ... отрисовка спрайта
  }
}
```

### Система перемещения (movement.js)

Система отвечает за брождение юнитов по карте:
- Состояния: `IDLE` → `WANDERING` → `MOVING` → `WANDERING`
- Генерация случайного маршрута (3-6 точек, валидация)
- Плавное движение со скоростью из конфига (по умолчанию 80 пикселей/сек)
- Паузы между перемещениями (2-4 секунды)
- Анимация спрайтов синхронизирована с движением через `updateByDistance()`

**MAP_GRID — единый источник правды о проходимости тайлов**

Все проверки проходимости проходят через `isTileWalkable()` из `core/tile-map.js`:
- Деревья — уже в MAP_GRID
- Здания — уже в MAP_GRID
- Юниты — проверяются отдельно через `getOccupiedPositions()`

**Логика проверки проходимости (как в bloggame):**
```
generateRandomRoute():
  1. neighbors = getNeighbors(current)
  2. valid = neighbors.filter(isTileWalkable)  // ← MAP_GRID
  3. valid = valid.filter(n => !occupiedPositions.has(n))  // юниты
  4. Если valid пуст → маршрут невозможен
```

**Поля юнита для движения:**
```javascript
{
  movement: {
    currentPath: [],       // массив точек пути [{x, y}, ...]
    pathStep: 0,          // текущий индекс в пути
    waitTimer: 2000,       // таймер ожидания (мс)
    isWaiting: true,       // флаг: ждёт или движется
    lastTile: null,       // последняя точка маршрута
  },
  renderX: 0,             // пиксельная координата X для рендера
  renderY: 0,             // пиксельная координата Y для рендера
  facing: 1,              // направление: 1 = вправо, -1 = влево
  animator: null,         // SpriteAnimator для анимации
  animatorState: 'idle', // текущее состояние анимации: 'idle' или 'walk'
}
```

**Конфиг в config.json:**
```json
{
  "wandering": {
    "enabled": true,
    "minSteps": 3,
    "maxSteps": 6,
    "waitDurationMin": 2000,
    "waitDurationMax": 4000,
    "maxDistanceFromCenter": 10,
    "speed": 80
  }
}
```

**Основные функции:**
- `updateMovement(state, deltaMs)` — главная функция, вызывается из loop.js
- `generateRandomRoute(startTile, prevTile, unitPositions)` — генерация маршрута
- `findPath(from, to)` — BFS поиск кратчайшего пути
- `validateRoute(waypoints, occupiedPositions)` — валидация маршрута
- `isTileValid(x, y)` — проверка проходимости через MAP_GRID
- `setWanderingConfig(config)` — установка конфига из main.js

 **Жизненный цикл движения юнита:**

 1. **Спавн (core/unit-factory.js)**
    - Юнит создаётся с `renderX = tileToScreen(x,y)` (пиксельные координаты)
    - `movement.isWaiting = true`
    - `waitTimer = 2000-4000ms` (случайно)
    - Статус: `WANDERING`

 2. **Ожидание (systems/movement.js)**
    - Юнит в статусе `WANDERING`
    - `waitTimer` уменьшается каждый тик
    - Анимация: `idle`

 3. **Генерация маршрута**
    - `generateRandomRoute()` создаёт 3-6 точек
    - `validateRoute()` проверяет валидность
    - `currentPath = route.slice(1)` (исключаем стартовую точку)
    - Статус меняется на: `MOVING`

 4. **Движение (systems/movement.js + core/render-loop.js)**
    - **ВАЖНО:** movement.js устанавливает ТОЛЬКО цель (`targetRenderX`, `targetRenderY`)
    - movement.js НЕ пишет в `renderX`/`renderY` напрямую!
    - render-loop.js интерполирует `renderX` → `targetRenderX` со скоростью 80px/сек
    - Анимация: `walk`, синхронизируется через `updateByDistance()`

 5. **Достижение цели**
    - movement.js проверяет: `renderDistX < 3 && renderDistY < 3`
    - Обновляются только tile координаты (`x`, `y`)
    - `targetRenderX`/`targetRenderY` очищаются (null)
    - Переход к следующему шагу пути или возврат в режим ожидания

 **Правило: Никакого телепорта**

 Движение ВСЕГДА проходит через интерполяцию в render-loop.js.
 Это гарантирует плавную анимацию независимо от состояния юнита.

 ### Синхронизация: movement.js ↔ render-loop.js

 **Проблема:** movement.js работает в game loop (1 тик/сек), render-loop в 60 FPS.

 **Решение:** Флаг `stepComplete` для синхронизации между системами.

 **Поля для синхронизации:**
 ```javascript
 {
   movement: {
     currentPath: [],       // массив точек пути
     pathStep: 0,          // текущий индекс
     targetRenderX: null, // цель интерполяции (пиксели)
     targetRenderY: null,
     stepComplete: false,   // ФЛАГ синхронизации!
     // ...
   }
 }
 ```

 **Contract между системами:**

 | movement.js | render-loop.js |
 |-----------|--------------|
 | Читает `targetRenderX/Y` | Пишет цель интерполяции |
 | Читает `stepComplete` | Ставит `stepComplete = true` при достижении |
 | Очищает цель → `null` | Очищает цель при `dist < 2` |
 | Увеличивает `pathStep++` | Интерполирует 60 FPS |

 **Алгоритм:**

 1. movement.js устанавливает цель: `targetRenderX/Y = {x, y}`
 2. render-loop.js интерполирует 60 раз/сек
 3. При достижении (`dist < 2`):
    - render-loop ставит `stepComplete = true`
    - render-loop очищает цель: `targetRenderX/Y = null`
 4. movement.js в след. тик видит `stepComplete`:
    - Обрабатывает следующий шаг пути
    - Сбрасывает флаг: `stepComplete = false`
    - Устанавливает новую цель

 **Как НЕЛЬЗЯ делать:**

 ❌ Две системы проверяют одно и то же (race condition):
 ```javascript
 // movement.js
 if (renderDistX < 3 && renderDistY < 3) { ... }

 // render-loop.js  
 if (dist < 2) { ... } // РАЗНЫЙ порог!
 ```

 ❌ Одна система пишет в renderX/Y, другая в tile координаты:
 ```javascript
 // movement.js
 unit.x = newTile; // tile координаты

 // render-loop.js
 unit.renderX = newPixel; // пиксельные — КОНФЛИКТ!
 ```

 **Проверка синхронизации (чеклист):**
 - [ ] Описана ли синхронизация между системами?
 - [ ] Есть ли явный флаг/событие для IPC?
 - [ ] Нет ли race conditions (двойные проверки)?
 - [ ] Совпадают ли пороги (threshold)?

 ### Архитектура рендеринга: два лупа

В игре работают **два независимых лупа**:

| Луп | Частота | Файл | Отвечает за |
|-----|---------|------|-------------|
| Game Loop | 1 тик/сек | `core/loop.js` | Игровая логика |
| Render Loop | 60 FPS | `core/render-loop.js` | Отрисовка карты |

**Порядок работы:**
```
Game Loop (1 сек)          Render Loop (60 FPS)
─────────────────          ───────────────────
1. updateMovement()    →   1. updateInterpolation()
2. updateResources()        2. updateAnimations()
3. updateUnits()            3. renderMap()
...                        ...
```

### Источник правды: renderX/renderY

**movement.js — источник правды для цели интерполяции.**

```javascript
// systems/movement.js — устанавливает цель
if (mv.targetRenderX !== targetPixel.screenX || mv.targetRenderY !== targetPixel.screenY) {
  mv.targetRenderX = targetPixel.screenX;
  mv.targetRenderY = targetPixel.screenY;
  
  // НЕ обновляем renderX/Y сразу! render-loop.js интерполирует плавно
}
```

**movement.js — обновляет только tile координаты при достижении.**

```javascript
// systems/movement.js — при достижении цели
if (renderDistX < 3 && renderDistY < 3) {
  // Обновляем только tile координаты, НЕ renderX/Y!
  unit.x = nextStep.x;
  unit.y = nextStep.y;
  // renderX/Y остаётся — render-loop продолжит интерполяцию
}
```

**render-loop.js — интерполирует плавно.**

```javascript
// core/render-loop.js — НЕ пишет при достижении!
function updateInterpolation(dt) {
  // ...
  // Если близко к цели — просто пропускаем, НЕ телепортируем!
  if (dist < 2) {
    continue; // ❌ НЕ: unit.renderX = targetX;
  }
  
  // Интерполируем плавно
  const maxMove = interpolationSpeed * (dt / 1000);
  const moveDistance = Math.min(dist, maxMove);
  unit.renderX += (dx / dist) * moveDistance;
  unit.renderY += (dy / dist) * moveDistance;
}
```

**ui/map/renderer.js — только читает.**

```javascript
// ui/map/renderer.js — НЕ пишет в renderX/Y!
function renderUnits(...) {
  screenX = unit.renderX;
  screenY = unit.renderY;
  // ❌ НЕ: unit.renderX = screenX;
}
```

### Anti-patterns (как делать НЕЛЬЗЯ)

**1. Не писать в renderX/Y из render-loop.js при достижении:**
```javascript
// ❌ НЕПРАВИЛЬНО — телепортация!
if (dist < 2) {
  unit.renderX = targetX;
  unit.renderY = targetY;
}
// ✅ РАВИЛЬНО — просто пропускаем
if (dist < 2) {
  continue;
}
```

**2. Не писать в renderX/Y из renderer.js:**
```javascript
// ❌ НЕПРАВИЛЬНО — race condition!
// НЕ: unit.renderX = screenX;
```

**3. Не телепортировать юнитов:**
```javascript
// ❌ НЕПРАВИЛЬНО — резкий скачок!
// unit.renderX = targetPixel.screenX;
// ✅ ПРАВИЛЬНО — только tile координаты
unit.x = nextStep.x;
unit.y = nextStep.y;
```

**Главное правило:**
- movement.js → `targetRenderX/Y` (цель) и `x,y` (tile)
- render-loop.js → `renderX/Y` (через интерполяцию)
- ui/renderer.js → читает `renderX/Y`

**Почему это важно:**
- movement.js обновляет цель раз в секунду
- render-loop.js интерполирует 60 раз в секунду
- Если несколько систем пишут в renderX/Y → race condition = телепортация!

### Рендеринг юнитов

`ui/map/renderer.js` рисует юнитов:

```javascript
function renderUnits(mapOffsetX, mapOffsetY, config) {
  // Используем renderX/Y из movement.js
  if (unit.renderX !== undefined && unit.renderY !== undefined && (unit.renderX !== 0 || unit.renderY !== 0)) {
    screenX = unit.renderX;
    screenY = unit.renderY;
  } else {
    // Fallback: вычисляем из tile координат
    const pos = tileToScreen(unit.x, unit.y);
    screenX = pos.screenX;
    screenY = pos.screenY;
  }
  // ...
}
```

**Защита от невидимых юнитов:**
- Если renderX/Y равны 0 — пересчитываем из tile координат
- Это гарантирует что юниты видны даже если movement.js ещё не обновил их

### Конфликты и как их избежать

**Золотое правило:** movement.js пишет в renderX/Y, все остальные только читают.

| Файл | Читает renderX/Y | Пишет renderX/Y |
|------|------------------|-----------------|
| movement.js | ✓ | ✓ (источник правды) |
| render-loop.js | ✓ | ✗ |
| renderer.js | ✓ | ✗ |
| unit-factory.js | ✗ | ✓ (при спавне) |

**Если нужно добавить новую систему которая работает с движением:**
1. movement.js должен обновлять renderX/Y
2. Новая система должна читать movement.targetRenderX/Y если нужна цель
3. Новая система НЕ должна писать в renderX/Y напрямую

### SpriteAnimator (utils/sprite-animator.js)

Система анимации спрайтов для юнитов — аналог bloggame SpriteAnimator.

**Основные возможности:**
- Загрузка кадров анимации для разных состояний (walk, idle)
- Анимация по времени (`update(dt)`)
- Анимация по расстоянию (`updateByDistance(pixels)`) — синхронизация с движением
- Поворот спрайта через scaleX (флип по горизонтали)

**Конфигурация анимаций:**
```javascript
// utils/sprite-animator.js
export const UNIT_ANIMATIONS = {
  worker: {
    states: {
      walk: { frames: [...], fps: 10, pixelsPerFrame: 16 },
      idle: { frames: [...], fps: 6, pixelsPerFrame: 16 }
    }
  },
  soldier: { ... },
  default: { ... }  // fallback на villager
};
```

**Инициализация:**
```javascript
// main.js
import { initUnitAnimators } from './core/unit-factory.js';

// После спавна юнитов
spawnStartingUnits(gameState);
await initUnitAnimators(gameState.units);
```

**Использование в renderer.js:**
```javascript
// Если есть аниматор — рисуем через него
if (unit.animator && unit.animator.isLoaded()) {
  unit.animator.draw(ctx, drawX, drawY, {
    scaleX: unit.facing || 1,
    width: 64,
    height: 64
  });
}
```
