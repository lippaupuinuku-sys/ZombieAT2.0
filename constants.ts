import { ClassType, ItemType, ZombieVariant } from "./types";

export const CANVAS_WIDTH = 3000;
export const CANVAS_HEIGHT = 3000;

export const PLAYER_SPEED = 5;
export const ZOMBIE_SPEED_BASE = 2.5;
export const BOSS_SPEED = 3.8;

export const WAVE_DURATION_SECONDS = 60; 

export const WEAPON_STATS: Record<ItemType, { damage: number; cooldown: number; range: number; spread: number; color: string; speed?: number }> = {
  // Originals
  [ItemType.WEAPON_PISTOL]: { damage: 15, cooldown: 30, range: 400, spread: 0.1, color: '#fbbf24' },
  [ItemType.WEAPON_RIFLE]: { damage: 30, cooldown: 10, range: 700, spread: 0.1, color: '#60a5fa' },
  [ItemType.WEAPON_SHOTGUN]: { damage: 12, cooldown: 55, range: 300, spread: 0.5, color: '#f87171' },
  
  // Tier 2
  [ItemType.WEAPON_SMG]: { damage: 10, cooldown: 5, range: 450, spread: 0.25, color: '#a3a3a3' },
  [ItemType.WEAPON_MINIGUN]: { damage: 12, cooldown: 2, range: 500, spread: 0.3, color: '#fb923c' },
  [ItemType.WEAPON_SNIPER]: { damage: 150, cooldown: 90, range: 1200, spread: 0.0, color: '#facc15', speed: 25 },
  [ItemType.WEAPON_MAGNUM]: { damage: 60, cooldown: 45, range: 600, spread: 0.05, color: '#d4d4d8' },
  [ItemType.WEAPON_LASER]: { damage: 25, cooldown: 12, range: 800, spread: 0.0, color: '#06b6d4', speed: 30 },
  [ItemType.WEAPON_PLASMA]: { damage: 40, cooldown: 20, range: 500, spread: 0.1, color: '#8b5cf6', speed: 8 },
  [ItemType.WEAPON_UZI]: { damage: 8, cooldown: 4, range: 350, spread: 0.35, color: '#9ca3af' },
  [ItemType.WEAPON_CROSSBOW]: { damage: 80, cooldown: 60, range: 900, spread: 0.02, color: '#166534', speed: 15 },
  [ItemType.WEAPON_FLAMETHROWER]: { damage: 6, cooldown: 3, range: 250, spread: 0.4, color: '#ea580c', speed: 7 },
  [ItemType.WEAPON_ROCKET]: { damage: 200, cooldown: 120, range: 800, spread: 0.1, color: '#1e293b', speed: 10 },

  // Tier 3
  [ItemType.WEAPON_VOID]: { damage: 300, cooldown: 150, range: 600, spread: 0.0, color: '#000000', speed: 5 },
  [ItemType.WEAPON_TESLA]: { damage: 5, cooldown: 1, range: 400, spread: 0.4, color: '#0ea5e9', speed: 20 },
  [ItemType.WEAPON_BIO]: { damage: 20, cooldown: 15, range: 500, spread: 0.2, color: '#84cc16', speed: 9 },
  [ItemType.WEAPON_GRENADE_LAUNCHER]: { damage: 100, cooldown: 80, range: 600, spread: 0.2, color: '#047857', speed: 12 },
  [ItemType.WEAPON_RAILGUN]: { damage: 500, cooldown: 180, range: 1500, spread: 0.0, color: '#f43f5e', speed: 40 },

  // Previous New Weapons
  [ItemType.WEAPON_GAUSS]: { damage: 45, cooldown: 8, range: 900, spread: 0.0, color: '#22d3ee', speed: 35 },
  [ItemType.WEAPON_HYDRA]: { damage: 15, cooldown: 20, range: 500, spread: 0.6, color: '#10b981', speed: 10 },
  [ItemType.WEAPON_BOLTER]: { damage: 70, cooldown: 25, range: 650, spread: 0.05, color: '#ca8a04', speed: 18 },
  [ItemType.WEAPON_PHASER]: { damage: 30, cooldown: 10, range: 800, spread: 0.0, color: '#818cf8', speed: 25 },
  [ItemType.WEAPON_SAW_BLADE]: { damage: 50, cooldown: 40, range: 500, spread: 0.1, color: '#94a3b8', speed: 8 },
  [ItemType.WEAPON_FLAK_CANNON]: { damage: 20, cooldown: 30, range: 400, spread: 0.7, color: '#475569', speed: 15 },
  [ItemType.WEAPON_NEEDLER]: { damage: 5, cooldown: 1, range: 400, spread: 0.15, color: '#ec4899', speed: 22 },
  [ItemType.WEAPON_ARC_WELDER]: { damage: 15, cooldown: 2, range: 200, spread: 0.3, color: '#6366f1', speed: 20 },
  [ItemType.WEAPON_SOUND_WAVE]: { damage: 10, cooldown: 20, range: 300, spread: 1.0, color: '#c084fc', speed: 10 },
  [ItemType.WEAPON_VOID_CANNON]: { damage: 800, cooldown: 300, range: 1000, spread: 0.0, color: '#171717', speed: 6 },
  [ItemType.WEAPON_CHAINSAW]: { damage: 15, cooldown: 5, range: 120, spread: 1.0, color: '#b91c1c', speed: 0 },
  [ItemType.WEAPON_BLACK_HOLE]: { damage: 5, cooldown: 180, range: 600, spread: 0.0, color: '#262626', speed: 4 },
  [ItemType.WEAPON_ICE_CANNON]: { damage: 20, cooldown: 10, range: 400, spread: 0.3, color: '#a5f3fc', speed: 12 },
  [ItemType.WEAPON_SHURIKEN]: { damage: 35, cooldown: 8, range: 500, spread: 0.2, color: '#e5e5e5', speed: 15 },
  [ItemType.WEAPON_LASER_SWORD]: { damage: 80, cooldown: 25, range: 150, spread: 0.5, color: '#4ade80', speed: 0 },

  // NEWEST WEAPONS (5)
  [ItemType.WEAPON_ACID_GUN]: { damage: 12, cooldown: 5, range: 400, spread: 0.3, color: '#84cc16', speed: 12 },
  [ItemType.WEAPON_STORM_BOW]: { damage: 60, cooldown: 40, range: 850, spread: 0.05, color: '#fcd34d', speed: 20 },
  [ItemType.WEAPON_SONIC_BLASTER]: { damage: 25, cooldown: 15, range: 450, spread: 0.8, color: '#d8b4fe', speed: 15 },
  [ItemType.WEAPON_NANO_RIFLE]: { damage: 40, cooldown: 8, range: 700, spread: 0.05, color: '#06b6d4', speed: 30 },
  [ItemType.WEAPON_GRAVITY_GUN]: { damage: 5, cooldown: 1, range: 300, spread: 0.1, color: '#4c1d95', speed: 25 },

  // Items (Damage 0)
  [ItemType.MEDKIT]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#4ade80' },
  [ItemType.REVIVE_KIT]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#a78bfa' },
  [ItemType.ITEM_NUKE]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#ef4444' },
  [ItemType.ITEM_SHIELD]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#38bdf8' },
  [ItemType.ITEM_SPEED]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#fde047' },
  [ItemType.ITEM_DAMAGE]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#dc2626' },
  [ItemType.ITEM_MAXHP]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#be123c' },
  [ItemType.ITEM_RAPID_FIRE]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#f97316' },
  [ItemType.ITEM_INVINCIBILITY]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#fcd34d' },
  [ItemType.ITEM_FREEZE]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#bae6fd' },
  [ItemType.ITEM_AIRSTRIKE]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#4c1d95' },
  [ItemType.ITEM_MAGNET]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#c026d3' },
  [ItemType.ITEM_UNLIMITED_AMMO]: { damage: 0, cooldown: 0, range: 0, spread: 0, color: '#84cc16' },
};

export const CLASS_STATS: Record<ClassType, { hp: number; speedMod: number }> = {
  [ClassType.SOLDIER]: { hp: 120, speedMod: 1 },
  [ClassType.MEDIC]: { hp: 100, speedMod: 1.15 },
  [ClassType.TANK]: { hp: 250, speedMod: 0.85 },
  [ClassType.SCOUT]: { hp: 80, speedMod: 1.3 },
  [ClassType.HEAVY]: { hp: 300, speedMod: 0.7 },
  [ClassType.SNIPER]: { hp: 90, speedMod: 1.0 },
  [ClassType.ENGINEER]: { hp: 110, speedMod: 1.0 },
  [ClassType.DEMOLITIONIST]: { hp: 130, speedMod: 0.9 },
  [ClassType.NINJA]: { hp: 90, speedMod: 1.4 },
  [ClassType.CYBORG]: { hp: 180, speedMod: 0.9 },
  [ClassType.SCIENTIST]: { hp: 80, speedMod: 1.1 },
  [ClassType.BERSERKER]: { hp: 150, speedMod: 1.1 },
  [ClassType.GUARDIAN]: { hp: 400, speedMod: 0.6 },
  // NEW CLASSES (5)
  [ClassType.PALADIN]: { hp: 200, speedMod: 0.9 },
  [ClassType.ALCHEMIST]: { hp: 100, speedMod: 1.1 },
  [ClassType.ASSASSIN]: { hp: 70, speedMod: 1.5 },
  [ClassType.COMMANDO]: { hp: 140, speedMod: 1.05 },
  [ClassType.PRIEST]: { hp: 90, speedMod: 1.1 },
};

export const ZOMBIE_BASE_HP = 50;
export const BOSS_BASE_HP = 8000;
export const ITEM_SPAWN_CHANCE = 0.05;

export const ZOMBIE_VARIANTS: ZombieVariant[] = [
  // Special
  { name: 'Necromancer', color: '#7e22ce', speedMod: 0.7, hpMod: 5.0, radiusMod: 1.6, isMage: true }, 
  { name: 'Spitter', color: '#10b981', speedMod: 0.9, hpMod: 0.5, radiusMod: 0.9, isRanged: true }, 
  { name: 'Licker', color: '#be123c', speedMod: 1.4, hpMod: 1.5, radiusMod: 1.2, isGrabber: true }, 
  { name: 'Goliath', color: '#2e1065', speedMod: 0.3, hpMod: 10.0, radiusMod: 2.5 }, 
  { name: 'Banshee', color: '#fef3c7', speedMod: 1.8, hpMod: 0.4, radiusMod: 0.8 }, 
  { name: 'Phantom', color: '#64748b', speedMod: 1.2, hpMod: 0.8, radiusMod: 1.0 }, 
  // NEW ZOMBIES (5)
  { name: 'Wight', color: '#a1a1aa', speedMod: 1.3, hpMod: 1.2, radiusMod: 1.0 },
  { name: 'Ghoul', color: '#15803d', speedMod: 1.1, hpMod: 1.8, radiusMod: 1.1 },
  { name: 'Stitcher', color: '#7f1d1d', speedMod: 0.6, hpMod: 4.0, radiusMod: 1.4 },
  { name: 'Broodmother', color: '#4c1d95', speedMod: 0.8, hpMod: 6.0, radiusMod: 2.0 },
  { name: 'Inferno', color: '#f59e0b', speedMod: 1.5, hpMod: 0.7, radiusMod: 1.1 },

  // ARMED ZOMBIES (10)
  { name: 'Soldier Zombie', color: '#57534e', speedMod: 1.0, hpMod: 1.2, radiusMod: 1.0, hasGun: true, gunType: ItemType.WEAPON_PISTOL },
  { name: 'Sniper Zombie', color: '#78350f', speedMod: 0.8, hpMod: 0.8, radiusMod: 0.9, hasGun: true, gunType: ItemType.WEAPON_SNIPER },
  { name: 'Gunner Zombie', color: '#3f6212', speedMod: 0.9, hpMod: 2.0, radiusMod: 1.2, hasGun: true, gunType: ItemType.WEAPON_MINIGUN },
  { name: 'Shotgun Zombie', color: '#9f1239', speedMod: 1.1, hpMod: 1.5, radiusMod: 1.1, hasGun: true, gunType: ItemType.WEAPON_SHOTGUN },
  { name: 'Rocket Zombie', color: '#1e1b4b', speedMod: 0.6, hpMod: 3.0, radiusMod: 1.3, hasGun: true, gunType: ItemType.WEAPON_ROCKET },
  { name: 'Plasma Zombie', color: '#6d28d9', speedMod: 0.8, hpMod: 2.5, radiusMod: 1.1, hasGun: true, gunType: ItemType.WEAPON_PLASMA },
  { name: 'Pyro Zombie', color: '#ea580c', speedMod: 1.0, hpMod: 2.0, radiusMod: 1.2, hasGun: true, gunType: ItemType.WEAPON_FLAMETHROWER },
  { name: 'Swat Zombie', color: '#27272a', speedMod: 1.1, hpMod: 4.0, radiusMod: 1.1, hasGun: true, gunType: ItemType.WEAPON_SMG },
  { name: 'Cyborg Zombie', color: '#0369a1', speedMod: 1.5, hpMod: 3.0, radiusMod: 1.0, hasGun: true, gunType: ItemType.WEAPON_LASER },
  { name: 'General Zombie', color: '#022c22', speedMod: 0.8, hpMod: 8.0, radiusMod: 1.8, hasGun: true, gunType: ItemType.WEAPON_VOID },

  // Standard
  { name: 'Walker', color: '#ef4444', speedMod: 1.0, hpMod: 1.0, radiusMod: 1.0 },
  { name: 'Runner', color: '#f87171', speedMod: 1.6, hpMod: 0.6, radiusMod: 0.9 },
  { name: 'Tank', color: '#7f1d1d', speedMod: 0.6, hpMod: 3.0, radiusMod: 1.5 },
  { name: 'Bloater', color: '#991b1b', speedMod: 0.5, hpMod: 2.0, radiusMod: 1.8 },
  { name: 'Crawler', color: '#b91c1c', speedMod: 0.8, hpMod: 0.5, radiusMod: 0.7 },
  { name: 'Ghost', color: '#d1d5db', speedMod: 1.3, hpMod: 0.7, radiusMod: 0.9 },
  { name: 'Brute', color: '#450a0a', speedMod: 0.9, hpMod: 2.5, radiusMod: 1.3 },
  { name: 'Infected', color: '#84cc16', speedMod: 1.2, hpMod: 0.9, radiusMod: 1.0 },
  { name: 'Hunter', color: '#f97316', speedMod: 1.8, hpMod: 0.8, radiusMod: 0.9 },
  { name: 'Armored', color: '#525252', speedMod: 0.7, hpMod: 4.0, radiusMod: 1.1 },
  { name: 'Radioactive', color: '#a3e635', speedMod: 1.1, hpMod: 1.5, radiusMod: 1.1 },
  { name: 'Elder', color: '#737373', speedMod: 0.5, hpMod: 0.5, radiusMod: 1.0 },
  { name: 'Child', color: '#fca5a5', speedMod: 1.9, hpMod: 0.4, radiusMod: 0.6 },
  { name: 'Mutant', color: '#4c1d95', speedMod: 1.2, hpMod: 2.0, radiusMod: 1.4 },
  { name: 'Screamer', color: '#fbbf24', speedMod: 1.4, hpMod: 0.7, radiusMod: 0.9 },
  { name: 'Colossus', color: '#27272a', speedMod: 0.4, hpMod: 6.0, radiusMod: 2.0 },
  { name: 'Stalker', color: '#0f172a', speedMod: 1.5, hpMod: 1.0, radiusMod: 0.9 },
  { name: 'Rotter', color: '#3f6212', speedMod: 0.9, hpMod: 1.1, radiusMod: 1.1 },
  { name: 'Frenzied', color: '#dc2626', speedMod: 2.2, hpMod: 0.5, radiusMod: 0.9 },
];