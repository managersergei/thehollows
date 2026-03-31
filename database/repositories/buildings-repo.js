// database/repositories/buildings-repo.js
import { getDatabase } from '../db-connector.js';
import { validateBuilding, validateBuildingSpot, validateBuildingUpgrade, validateBuildingUpgradeRequirement } from '../../core/validator.js';

export const buildingsRepo = {
  // === BUILDINGS (используем buildings_catalog) ===
  async getAllBuildings() {
    const db = await getDatabase();
    return db.getAll('buildings_catalog');
  },

  async getBuildingById(id) {
    const db = await getDatabase();
    return db.get('buildings_catalog', id);
  },

  async addBuilding(building) {
    const db = await getDatabase();
    const validated = validateBuilding(building);
    await db.add('buildings_catalog', validated);
    return validated;
  },

  async updateBuilding(id, updates) {
    const db = await getDatabase();
    await db.put('buildings_catalog', { ...updates, id });
    return db.get('buildings_catalog', id);
  },

  async deleteBuilding(id) {
    const db = await getDatabase();
    await db.delete('buildings_catalog', id);
  },

  // === BUILDING_SPOTS ===
  async getAllBuildingSpots() {
    const db = await getDatabase();
    return db.getAll('building_spots');
  },

  async getBuildingSpotById(id) {
    const db = await getDatabase();
    return db.get('building_spots', id);
  },

  async getBuildingSpotByCoords(x, y) {
    const db = await getDatabase();
    const spots = await db.getAll('building_spots');
    return spots.find(s => s.x === x && s.y === y);
  },

  async addBuildingSpot(spot) {
    const db = await getDatabase();
    const validated = validateBuildingSpot(spot);
    await db.add('building_spots', validated);
    return validated;
  },

  async updateBuildingSpot(id, updates) {
    const db = await getDatabase();
    await db.put('building_spots', { ...updates, id });
    return db.get('building_spots', id);
  },

  async deleteBuildingSpot(id) {
    const db = await getDatabase();
    await db.delete('building_spots', id);
  },

  // === BUILDING_UPGRADES ===
  async getAllBuildingUpgrades() {
    const db = await getDatabase();
    return db.getAll('building_upgrades');
  },

  async getBuildingUpgradeById(id) {
    const db = await getDatabase();
    return db.get('building_upgrades', id);
  },

  async getBuildingUpgradesByBuildingId(buildingId) {
    const db = await getDatabase();
    const upgrades = await db.getAll('building_upgrades');
    return upgrades.filter(u => u.buildingId === buildingId);
  },

  async addBuildingUpgrade(upgrade) {
    const db = await getDatabase();
    const validated = validateBuildingUpgrade(upgrade);
    await db.add('building_upgrades', validated);
    return validated;
  },

  async updateBuildingUpgrade(id, updates) {
    const db = await getDatabase();
    await db.put('building_upgrades', { ...updates, id });
    return db.get('building_upgrades', id);
  },

  async deleteBuildingUpgrade(id) {
    const db = await getDatabase();
    await db.delete('building_upgrades', id);
  },

  // === BUILDING_UPGRADE_REQUIREMENTS ===
  async getAllRequirements() {
    const db = await getDatabase();
    return db.getAll('building_upgrade_requirements');
  },

  async getRequirementsByUpgradeId(upgradeId) {
    const db = await getDatabase();
    const reqs = await db.getAll('building_upgrade_requirements');
    return reqs.filter(r => r.upgradeId === upgradeId);
  },

  async addRequirement(req) {
    const db = await getDatabase();
    const validated = validateBuildingUpgradeRequirement(req);
    await db.add('building_upgrade_requirements', validated);
    return validated;
  },

  async deleteRequirement(id) {
    const db = await getDatabase();
    await db.delete('building_upgrade_requirements', id);
  },

  async deleteRequirementsByUpgradeId(upgradeId) {
    const db = await getDatabase();
    const reqs = await db.getAll('building_upgrade_requirements');
    const toDelete = reqs.filter(r => r.upgradeId === upgradeId);
    for (const req of toDelete) {
      await db.delete('building_upgrade_requirements', req.id);
    }
  },

  // === TRANSACTIONS ===
  async transactionally(callback) {
    const db = await getDatabase();
    const tx = db.transaction([
      'buildings_catalog', 'building_spots', 'building_upgrades', 'building_upgrade_requirements'
    ]);
    try {
      await callback(tx);
      await tx.done;
    } catch (error) {
      tx.abort();
      throw error;
    }
  }
};
