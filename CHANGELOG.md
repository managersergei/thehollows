# CHANGELOG.md — История изменений

## [Unreleased]

### Added
- RULES.md — документация принятых решений
- systems/units.js — спавн юнитов и жизненный цикл
- gameEvents — pub/sub для связи систем
- scripts.js — нарративные триггеры
- nextUnitId в state — синхронизация ID

### Fixed
- logger.js — синтаксическая ошибка (лишняя скобка)
- scripts.js — _pendingSpawns → gameEvents.emit()
- units.js — _unitIdCounter → state.nextUnitId
- loop.js — подключён updateUnits()

### Changed
- Структура папок по ARCHITECTURE.md
- Импорты в main.js — убран неиспользуемый gameEvents

---

## v0.0.1 — MVP (2026-03-31)

### Added
- main.js — точка входа
- core/state.js — gameState creation
- core/loop.js — игровой тик
- core/clock.js — управление временем
- core/input-queue.js — очередь действий
- core/validator.js — валидация конфигов
- utils/constants.js — все константы
- utils/logger.js — логирование
- utils/math.js — утилиты
- utils/save.js — сохранение/загрузка
- data/config.json — параметры игры
- events/events.json — нарративные скрипты
- index.html — базовый UI