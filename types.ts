export enum UnitType {
  PLAYER = 'PLAYER',
  BOT = 'BOT',
  ZOMBIE = 'ZOMBIE',
  BOSS = 'BOSS'
}

export enum ClassType {
  SOLDIER = 'SOLDIER', 
  MEDIC = 'MEDIC',     
  TANK = 'TANK',
  // Previous Classes
  SCOUT = 'SCOUT',
  HEAVY = 'HEAVY',
  SNIPER = 'SNIPER',
  ENGINEER = 'ENGINEER',
  DEMOLITIONIST = 'DEMOLITIONIST',
  NINJA = 'NINJA',
  CYBORG = 'CYBORG',
  SCIENTIST = 'SCIENTIST',
  BERSERKER = 'BERSERKER',
  GUARDIAN = 'GUARDIAN',
  // NEW CLASSES (5)
  PALADIN = 'PALADIN',
  ALCHEMIST = 'ALCHEMIST',
  ASSASSIN = 'ASSASSIN',
  COMMANDO = 'COMMANDO',
  PRIEST = 'PRIEST'
}

export enum ItemType {
  // Original
  WEAPON_PISTOL = 'WEAPON_PISTOL',
  WEAPON_RIFLE = 'WEAPON_RIFLE',
  WEAPON_SHOTGUN = 'WEAPON_SHOTGUN',
  MEDKIT = 'MEDKIT',
  REVIVE_KIT = 'REVIVE_KIT',
  
  // Previous New Weapons
  WEAPON_SMG = 'WEAPON_SMG',
  WEAPON_SNIPER = 'WEAPON_SNIPER',
  WEAPON_MINIGUN = 'WEAPON_MINIGUN',
  WEAPON_MAGNUM = 'WEAPON_MAGNUM',
  WEAPON_LASER = 'WEAPON_LASER',
  WEAPON_PLASMA = 'WEAPON_PLASMA',
  WEAPON_UZI = 'WEAPON_UZI',
  WEAPON_CROSSBOW = 'WEAPON_CROSSBOW',
  WEAPON_FLAMETHROWER = 'WEAPON_FLAMETHROWER',
  WEAPON_ROCKET = 'WEAPON_ROCKET',
  WEAPON_VOID = 'WEAPON_VOID',
  WEAPON_TESLA = 'WEAPON_TESLA',
  WEAPON_BIO = 'WEAPON_BIO',
  WEAPON_GRENADE_LAUNCHER = 'WEAPON_GRENADE_LAUNCHER',
  WEAPON_RAILGUN = 'WEAPON_RAILGUN',
  WEAPON_GAUSS = 'WEAPON_GAUSS',
  WEAPON_HYDRA = 'WEAPON_HYDRA',
  WEAPON_BOLTER = 'WEAPON_BOLTER',
  WEAPON_PHASER = 'WEAPON_PHASER',
  WEAPON_SAW_BLADE = 'WEAPON_SAW_BLADE',
  WEAPON_FLAK_CANNON = 'WEAPON_FLAK_CANNON',
  WEAPON_NEEDLER = 'WEAPON_NEEDLER',
  WEAPON_ARC_WELDER = 'WEAPON_ARC_WELDER',
  WEAPON_SOUND_WAVE = 'WEAPON_SOUND_WAVE',
  WEAPON_VOID_CANNON = 'WEAPON_VOID_CANNON',
  WEAPON_CHAINSAW = 'WEAPON_CHAINSAW',
  WEAPON_BLACK_HOLE = 'WEAPON_BLACK_HOLE',
  WEAPON_ICE_CANNON = 'WEAPON_ICE_CANNON',
  WEAPON_SHURIKEN = 'WEAPON_SHURIKEN',
  WEAPON_LASER_SWORD = 'WEAPON_LASER_SWORD',

  // NEWEST WEAPONS (5)
  WEAPON_ACID_GUN = 'WEAPON_ACID_GUN',
  WEAPON_STORM_BOW = 'WEAPON_STORM_BOW',
  WEAPON_SONIC_BLASTER = 'WEAPON_SONIC_BLASTER',
  WEAPON_NANO_RIFLE = 'WEAPON_NANO_RIFLE',
  WEAPON_GRAVITY_GUN = 'WEAPON_GRAVITY_GUN',

  // Items
  ITEM_NUKE = 'ITEM_NUKE',
  ITEM_SHIELD = 'ITEM_SHIELD',
  ITEM_SPEED = 'ITEM_SPEED',
  ITEM_DAMAGE = 'ITEM_DAMAGE',
  ITEM_MAXHP = 'ITEM_MAXHP',
  ITEM_RAPID_FIRE = 'ITEM_RAPID_FIRE',
  ITEM_INVINCIBILITY = 'ITEM_INVINCIBILITY',
  ITEM_FREEZE = 'ITEM_FREEZE',
  ITEM_AIRSTRIKE = 'ITEM_AIRSTRIKE',
  ITEM_MAGNET = 'ITEM_MAGNET',
  ITEM_UNLIMITED_AMMO = 'ITEM_UNLIMITED_AMMO'
}

export interface ZombieVariant {
  name: string;
  color: string;
  speedMod: number;
  hpMod: number;
  radiusMod: number;
  isMage?: boolean; 
  isRanged?: boolean; 
  isGrabber?: boolean;
  hasGun?: boolean; // New: Zombie holds a gun
  gunType?: ItemType; // The gun they hold
}

export interface Position {
  x: number;
  y: number;
}

export interface Entity extends Position {
  id: string;
  radius: number;
  color: string;
}

export interface Unit extends Entity {
  type: UnitType;
  classType: ClassType;
  hp: number;
  maxHp: number;
  speed: number;
  angle: number;
  dead: boolean;
  weapon: ItemType;
  ammo: number; 
  attackCooldown: number;
  maxCooldown: number;
  targetId: string | null;
  reviveKits: number;
  skinSeed: number;
  isInfected: boolean; // TRUE if player/bot has turned into a zombie

  // Buffs / Debuffs
  speedBuffTimer?: number;
  damageBuffTimer?: number;
  shieldTimer?: number;
  stunTimer?: number; 
  rapidFireTimer?: number; // New
  invincibilityTimer?: number; // New
  frozenTimer?: number; // New (for zombies)
  variant?: ZombieVariant; 

  grabbedBy?: string | null; 
  grabTarget?: string | null; 
}

export interface Item extends Entity {
  type: ItemType;
  claimed: boolean; 
}

export interface Projectile extends Entity {
  vx: number;
  vy: number;
  damage: number;
  ownerType: UnitType;
  life: number;
  isRocket?: boolean;
  causesStun?: boolean;
  isBlackHole?: boolean; // New
}

export interface Particle extends Position {
  id: string;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  type: 'BLOOD' | 'FIRE' | 'SPARK' | 'TEXT' | 'ICE' | 'VOID';
  text?: string;
}

export interface GameStats {
  day: number;
  zombiesAlive: number;
  isBossActive: boolean;
  bossMaxHp: number;
  waveTimer: number; 
}

export interface MultiplayerConfig {
  isMultiplayer: boolean;
  isHost: boolean;
  roomId: string;
}