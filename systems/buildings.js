// systems/buildings.js
// Система управления зданиями
import { buildingsRepo } from '../database/repositories/buildings-repo.js';
import buildingEffectsData from '../data/building-effects.json';

const { effects, buildingEffects } = buildingEffectsData;

// Кэш для каталога зданий
let buildingsCatalogCache = null;

/**
 * Получить каталог зданий (с кэшированием)
 */
export async function getBuildingsCatalog() {
  if (buildingsCatalogCache) {
    return buildingsCatalogCache;
  }
  
  try {
    const db = await import('../database/db-connector.js').then(m => m.getDatabase());
    const catalog = await db.getAll('buildings_catalog');
    buildingsCatalogCache = catalog;
    return catalog;
  } catch (err) {
    console.warn('Failed to load buildings catalog:', err);
    return [];
  }
}

/**
 * Получить здание по ID из каталога
 */
export async function getBuildingFromCatalog(buildingId) {
  const catalog = await getBuildingsCatalog();
  return catalog.find(b => b.id === buildingId);
}

/**
 * Получить здания по категории
 */
export async function getBuildingsByCategory(category) {
  const catalog = await getBuildingsCatalog();
  return catalog.filter(b => b.category === category);
}

/**
 * Получить эффекты здания
 */
export function getBuildingEffects(buildingId) {
  const effectIds = buildingEffects[buildingId] || [];
  return effectIds.map(id => effects.find(e => e.id === id)).filter(Boolean);
}

/**
 * Применить эффект здания к игровому состоянию
 */
export function applyBuildingEffect(effect, gameState) {
  switch (effect.type) {
    case 'storage':
      if (gameState.resources[effect.resource] !== undefined) {
        gameState.resources[`storage_${effect.resource}`] += effect.bonus;
      }
      break;
    case 'gathering_speed':
      if (gameState.gatheringMultipliers && gameState.gatheringMultipliers[effect.resource]) {
        gameState.gatheringMultipliers[effect.resource] *= effect.multiplier;
      }
      break;
    case 'hp_regen':
      gameState.hpRegenBonus = (gameState.hpRegenBonus || 0) + effect.bonus;
      break;
    case 'healing':
      gameState.healingMultiplier = (gameState.healingMultiplier || 1) * effect.multiplier;
      break;
    case 'vision_radius':
      gameState.visionRadius = (gameState.visionRadius || 5) + effect.bonus;
      break;
    case 'build_radius':
      gameState.buildRadius = (gameState.buildRadius || 3) + effect.bonus;
      break;
    case 'food_efficiency':
      gameState.foodEfficiency = (gameState.foodEfficiency || 1) * effect.multiplier;
      break;
    case 'defense':
      gameState.defenseBonus = (gameState.defenseBonus || 0) + effect.bonus;
      break;
    case 'unlock':
      gameState.unlockedFeatures = gameState.unlockedFeatures || {};
      gameState.unlockedFeatures[effect.feature] = true;
      break;
    default:
      break;
  }
}

/**
 * Очистить кэш каталога
 */
export function clearBuildingsCatalogCache() {
  buildingsCatalogCache = null;
}
