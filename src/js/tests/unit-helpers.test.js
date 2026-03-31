// src/js/tests/unit-helpers.test.js
// Тесты для utils/unit-helpers.js

import { getAliveUnits, getWorkers, getUnitsByAge, getUnitsByClass, getUnitStats } from '../../utils/unit-helpers.js';
import { UNIT_STATUS, UNIT_AGE, UNIT_CLASS } from '../../utils/constants.js';

// Мок state для тестов
function createMockState(units) {
  return { units };
}

describe('unit-helpers', () => {
  describe('getAliveUnits', () => {
    it('должен возвращать только живых юнитов', () => {
      const state = createMockState([
        { id: '1', status: UNIT_STATUS.IDLE },
        { id: '2', status: UNIT_STATUS.DEAD },
        { id: '3', status: UNIT_STATUS.WORKING },
      ]);
      
      const alive = getAliveUnits(state);
      expect(alive.length).toBe(2);
      expect(alive.map(u => u.id)).toEqual(['1', '3']);
    });
  });

  describe('getWorkers', () => {
    it('должен возвращать только работающих взрослых юнитов', () => {
      const state = createMockState([
        { id: '1', status: UNIT_STATUS.IDLE, age: UNIT_AGE.ADULT },
        { id: '2', status: UNIT_STATUS.DEAD, age: UNIT_AGE.ADULT },
        { id: '3', status: UNIT_STATUS.WORKING, age: UNIT_AGE.CHILD },
        { id: '4', status: UNIT_STATUS.WORKING, age: UNIT_AGE.VETERAN },
      ]);
      
      const workers = getWorkers(state);
      expect(workers.length).toBe(2);
      expect(workers.map(u => u.id)).toEqual(['1', '4']);
    });
  });

  describe('getUnitsByAge', () => {
    it('должен фильтровать по возрасту', () => {
      const state = createMockState([
        { id: '1', age: UNIT_AGE.CHILD, status: UNIT_STATUS.IDLE },
        { id: '2', age: UNIT_AGE.ADULT, status: UNIT_STATUS.IDLE },
        { id: '3', age: UNIT_AGE.CHILD, status: UNIT_STATUS.DEAD },
      ]);
      
      const children = getUnitsByAge(state, UNIT_AGE.CHILD);
      expect(children.length).toBe(1);
      expect(children[0].id).toBe('1');
    });
  });

  describe('getUnitsByClass', () => {
    it('должен фильтровать по классу', () => {
      const state = createMockState([
        { id: '1', class: UNIT_CLASS.WORKER, status: UNIT_STATUS.IDLE },
        { id: '2', class: UNIT_CLASS.SOLDIER, status: UNIT_STATUS.IDLE },
        { id: '3', class: UNIT_CLASS.WORKER, status: UNIT_STATUS.DEAD },
      ]);
      
      const workers = getUnitsByClass(state, UNIT_CLASS.WORKER);
      expect(workers.length).toBe(1);
      expect(workers[0].id).toBe('1');
    });
  });

  describe('getUnitStats', () => {
    it('должен считать статистику', () => {
      const state = createMockState([
        { id: '1', age: UNIT_AGE.ADULT, class: UNIT_CLASS.WORKER, status: UNIT_STATUS.IDLE },
        { id: '2', age: UNIT_AGE.VETERAN, class: UNIT_CLASS.SOLDIER, status: UNIT_STATUS.WORKING },
        { id: '3', age: UNIT_AGE.CHILD, class: UNIT_CLASS.WORKER, status: UNIT_STATUS.IDLE },
        { id: '4', age: UNIT_AGE.ADULT, class: UNIT_CLASS.WORKER, status: UNIT_STATUS.DEAD },
      ]);
      
      const stats = getUnitStats(state);
      
      expect(stats.total).toBe(4);
      expect(stats.alive).toBe(3);
      expect(stats.workers).toBe(2);
      expect(stats.children).toBe(1);
      expect(stats.byClass).toEqual({
        [UNIT_CLASS.WORKER]: 2,
        [UNIT_CLASS.SOLDIER]: 1,
      });
    });
  });
});
