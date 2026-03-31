// systems/placement-rules.js
import placementRulesData from '../data/placement-rules.json';
import { buildingsRepo } from '../database/repositories/buildings-repo.js';

const { minDistanceBetweenBuildings, zones, buildingZoneRules } = placementRulesData;

export const placementRules = {
  /**
   * Проверяет, можно ли разместить здание в данных координатах
   * @param {number} x - координата X
   * @param {number} y - координата Y
   * @param {string} buildingType - тип здания
   * @param {Array} existingBuildings - существующие здания
   * @param {Array} resourceSpots - точки ресурсов
   * @returns {{valid: boolean, reason?: string}}
   */
  async canPlaceBuilding(x, y, buildingType, existingBuildings = [], resourceSpots = []) {
    // Проверка минимальной дистанции до других зданий
    for (const building of existingBuildings) {
      if (building.x === undefined || building.y === undefined) continue;
      const distance = Math.sqrt(
        Math.pow(building.x - x, 2) + Math.pow(building.y - y, 2)
      );
      if (distance < minDistanceBetweenBuildings) {
        return {
          valid: false,
          reason: `Too close to existing building (${building.type})`
        };
      }
    }

    // Проверка зональных правил
    const zoneRule = buildingZoneRules[buildingType];
    if (zoneRule) {
      const distanceFromCenter = Math.sqrt(x * x + y * y);
      const zone = this.getZoneForDistance(distanceFromCenter);
      
      if (zoneRule.zone && zone !== zoneRule.zone) {
        return {
          valid: false,
          reason: `${buildingType} must be placed in ${zoneRule.zone} zone`
        };
      }
      
      if (zoneRule.adjacentToResource) {
        const hasAdjacentResource = this.checkAdjacentResource(
          x, y, zoneRule.adjacentToResource, resourceSpots
        );
        if (!hasAdjacentResource) {
          return {
            valid: false,
            reason: `${buildingType} must be adjacent to ${zoneRule.adjacentToResource}`
          };
        }
      }
      
      if (zoneRule.edgeOnly && distanceFromCenter < this.getZoneRadius(zone) - 1) {
        return {
          valid: false,
          reason: `${buildingType} must be placed at the edge of the ${zone} zone`
        };
      }
    }

    return { valid: true };
  },

  /**
   * Определяет зону по дистанции от центра
   */
  getZoneForDistance(distance) {
    const sortedZones = [...zones].sort((a, b) => a.radius - b.radius);
    for (const zone of sortedZones) {
      if (distance <= zone.radius) {
        return zone.id;
      }
    }
    return sortedZones[sortedZones.length - 1].id;
  },

  /**
   * Получает радиус зоны
   */
  getZoneRadius(zoneId) {
    const zone = zones.find(z => z.id === zoneId);
    return zone ? zone.radius : 10;
  },

  /**
   * Проверяет наличие ресурса рядом с координатами
   */
  checkAdjacentResource(x, y, resourceType, resourceSpots) {
    const threshold = 3; // Радиус проверки
    return resourceSpots.some(spot => {
      if (spot.type !== resourceType) return false;
      const distance = Math.sqrt(
        Math.pow(spot.x - x, 2) + Math.pow(spot.y - y, 2)
      );
      return distance <= threshold;
    });
  },

  /**
   * Получает приоритет зоны
   */
  getZonePriority(zoneId) {
    const zone = zones.find(z => z.id === zoneId);
    return zone ? zone.priority : 99;
  },

  /**
   * Получает все доступные зоны
   */
  getZones() {
    return zones;
  },

  /**
   * Получает правила для конкретного типа здания
   */
  getBuildingZoneRule(buildingType) {
    return buildingZoneRules[buildingType] || null;
  },

  /**
   * Проверяет, является ли здание обязательным (required)
   */
  isBuildingRequired(buildingType) {
    const rule = buildingZoneRules[buildingType];
    return rule && rule.required === true;
  },

  /**
   * Получает минимальную дистанцию между зданиями
   */
  getMinDistance() {
    return minDistanceBetweenBuildings;
  }
};
