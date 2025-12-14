import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Joystick } from './components/Joystick';
import { Unit, UnitType, Item, ItemType, Projectile, ClassType, ZombieVariant, Particle, MultiplayerConfig } from './types';
import { CANVAS_HEIGHT, CANVAS_WIDTH, CLASS_STATS, WEAPON_STATS, ZOMBIE_BASE_HP, ZOMBIE_SPEED_BASE, BOSS_BASE_HP, BOSS_SPEED, PLAYER_SPEED, ZOMBIE_VARIANTS } from './constants';
import { Target, Shield, Heart, Skull, Pause, Zap, Crosshair, Radiation, Eye, Hand, Timer, RefreshCcw, Syringe, Plus, X, Wifi, Users, Copy, ArrowRight, PlayCircle, LogOut } from 'lucide-react';
import Peer, { DataConnection } from 'peerjs';

interface GameProps {
  botCount: number;
  waveDuration: number;
  multiplayerConfig: MultiplayerConfig;
  onExit: () => void;
}

// --- AUDIO SYSTEM (Web Audio API) ---
const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
let audioCtx: AudioContext | null = null;

const playSound = (type: 'SHOOT' | 'HIT' | 'POWERUP' | 'EXPLOSION' | 'REVIVE') => {
  if (!audioCtx) audioCtx = new AudioContextClass();
  if (audioCtx.state === 'suspended') audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  const now = audioCtx.currentTime;

  if (type === 'SHOOT') {
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(0.01, now + 0.1);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'HIT') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, now);
    osc.frequency.linearRampToValueAtTime(50, now + 0.05);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.05);
    osc.start(now);
    osc.stop(now + 0.05);
  } else if (type === 'POWERUP') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.linearRampToValueAtTime(800, now + 0.1);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  } else if (type === 'REVIVE') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.linearRampToValueAtTime(600, now + 0.4);
    osc.frequency.linearRampToValueAtTime(300, now + 0.8);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.linearRampToValueAtTime(0.01, now + 0.8);
    osc.start(now);
    osc.stop(now + 0.8);
  } else if (type === 'EXPLOSION') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(100, now);
    osc.frequency.exponentialRampToValueAtTime(1, now + 0.5);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
    osc.start(now);
    osc.stop(now + 0.5);
  }
};

const Game: React.FC<GameProps> = ({ botCount, waveDuration, multiplayerConfig, onExit }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // Game Flow State
  const [gameStarted, setGameStarted] = useState(!multiplayerConfig.isMultiplayer); // Solo starts immediately
  const [gameOver, setGameOver] = useState(false);
  const [victory, setVictory] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  
  const [day, setDay] = useState(1);
  const [autoShoot, setAutoShoot] = useState(false);
  const [hudStats, setHudStats] = useState({ hp: 100, maxHp: 100, ammo: -1, weapon: ItemType.WEAPON_PISTOL, reviveKits: 0 });
  const [message, setMessage] = useState<string | null>(multiplayerConfig.isMultiplayer ? "Sala de Espera" : "Dia 1 Começou");
  const [spectating, setSpectating] = useState(false);
  const [isGrabbed, setIsGrabbed] = useState(false);
  const [waveTimeLeft, setWaveTimeLeft] = useState(waveDuration);
  const [showReviveSelector, setShowReviveSelector] = useState(false);
  const [deadBots, setDeadBots] = useState<Unit[]>([]);
  const [connectedPlayersCount, setConnectedPlayersCount] = useState(1);
  const [myPlayerId, setMyPlayerId] = useState('player'); // 'player' for Host, 'player-client-id' for clients
  const [connectedPeerIds, setConnectedPeerIds] = useState<string[]>([]); // For Lobby UI

  // Game State Refs
  const unitsRef = useRef<Unit[]>([]);
  const itemsRef = useRef<Item[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const cameraRef = useRef({ x: 0, y: 0, shake: 0 });
  const inputsRef = useRef({ moveX: 0, moveY: 0, shooting: false });
  const statsRef = useRef({ day: 1, zombiesToSpawn: 0, frame: 0, reviveKitsSpawnedToday: 0, waveTimer: waveDuration * 60 });
  
  // Multiplayer Refs
  const peerRef = useRef<Peer | null>(null);
  const connectionsRef = useRef<DataConnection[]>([]);
  const remoteInputsRef = useRef<Record<string, { moveX: number, moveY: number, shooting: boolean }>>({});

  // Helper: Distance
  const dist = (a: { x: number, y: number }, b: { x: number, y: number }) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
  const generateId = () => Math.random().toString(36).substr(2, 9);

  // OPTIMIZED PARTICLE SYSTEM
  const spawnParticle = (x: number, y: number, color: string, count: number, type: 'BLOOD' | 'FIRE' | 'SPARK' | 'ICE' | 'VOID' = 'BLOOD') => {
      // PERFORMANCE: Drastically reduced default count (0.15 multiplier instead of 0.4)
      const adjustedCount = Math.max(2, Math.ceil(count * 0.15)); 
      
      for(let i=0; i<adjustedCount; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = Math.random() * (type === 'BLOOD' ? 3 : 5);
          particlesRef.current.push({
              id: generateId(),
              x, y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              life: 10 + Math.random() * 8, // Reduced life
              maxLife: 20,
              color: type === 'BLOOD' ? (Math.random() > 0.5 ? '#991b1b' : '#dc2626') : color,
              size: Math.random() * 2 + 1, // Smaller particles
              type
          });
      }
      // PERFORMANCE: Hard cap on particles array length to prevent lag
      if (particlesRef.current.length > 50) {
          particlesRef.current.splice(0, particlesRef.current.length - 50);
      }
  };

  // --- MULTIPLAYER SETUP ---
  useEffect(() => {
    if (!multiplayerConfig.isMultiplayer) {
        initGame();
        return;
    }

    let peer: Peer;
    if (multiplayerConfig.isHost) {
        peer = new Peer(multiplayerConfig.roomId);
    } else {
        peer = new Peer(); // Random ID for client
    }
    
    peerRef.current = peer;

    peer.on('open', (id) => {
        console.log('Peer Connected with ID:', id);
        
        if (multiplayerConfig.isHost) {
            setMessage("Aguardando Jogadores...");
            // Host initializes Lobby State (unitsRef populated with just Host for now)
            initGame(); 
        } else {
             setMessage("Conectando ao Host...");
             // Client Connects to Host ID
             const conn = peer.connect(multiplayerConfig.roomId);
             
             conn.on('open', () => {
                 console.log("Connected to host!");
                 setMessage("Conectado! Aguardando Host iniciar...");
                 setMyPlayerId(`player-${peer.id}`); 
             });

             conn.on('data', (data: any) => {
                 if (data.type === 'GAME_START') {
                     setGameStarted(true);
                     setMessage("A Partida Começou!");
                     setTimeout(() => setMessage(null), 2000);
                 }
                 else if (data.type === 'STATE') {
                     // Sync State
                     unitsRef.current = data.units;
                     itemsRef.current = data.items;
                     projectilesRef.current = data.projectiles;
                     statsRef.current.day = data.day;
                     setDay(data.day);
                     setWaveTimeLeft(data.waveTime);
                     // Find my stats
                     const me = data.units.find((u: Unit) => u.id === `player-${peer.id}`);
                     if (me) {
                         setHudStats({ hp: me.hp, maxHp: me.maxHp, ammo: me.ammo, weapon: me.weapon, reviveKits: me.reviveKits });
                         if (me.dead) setSpectating(true);
                         else setSpectating(false);
                         if (me.grabbedBy) setIsGrabbed(true);
                         else setIsGrabbed(false);
                     }
                 } else if (data.type === 'INIT_ACK') {
                     console.log("Received Init Ack from Host");
                     setMyPlayerId(data.playerId);
                 }
             });

             // CLIENT DETECTS HOST DISCONNECT
             conn.on('close', () => {
                 alert("O Host encerrou a sessão.");
                 onExit(); // Go back to menu
             });

             conn.on('error', (err) => {
                 console.error("Connection error:", err);
                 setMessage("Erro de Conexão");
             });

             connectionsRef.current.push(conn);
        }
    });

    peer.on('connection', (conn) => {
        // HOST ONLY: Receive connection from client
        if (multiplayerConfig.isHost) {
            conn.on('open', () => {
                console.log('New Client Connected:', conn.peer);
                connectionsRef.current.push(conn);
                setConnectedPlayersCount(prev => prev + 1);
                setConnectedPeerIds(prev => [...prev, conn.peer]);
                
                // Spawn a new player unit for this client immediately in lobby
                const newPlayerId = `player-${conn.peer}`;
                const allClassTypes = Object.values(ClassType);
                const randomClass = allClassTypes[Math.floor(Math.random() * allClassTypes.length)];
                const stats = CLASS_STATS[randomClass];

                const newPlayer: Unit = {
                    id: newPlayerId,
                    type: UnitType.PLAYER,
                    classType: randomClass,
                    x: CANVAS_WIDTH / 2 + (Math.random()-0.5)*150,
                    y: CANVAS_HEIGHT / 2 + (Math.random()-0.5)*150,
                    radius: 15,
                    color: '#22c55e',
                    hp: stats.hp,
                    maxHp: stats.hp,
                    speed: PLAYER_SPEED * stats.speedMod,
                    angle: 0,
                    dead: false,
                    weapon: ItemType.WEAPON_PISTOL,
                    ammo: -1,
                    attackCooldown: 0,
                    maxCooldown: 30,
                    targetId: null,
                    reviveKits: 0,
                    skinSeed: Math.random(),
                    isInfected: false
                };
                unitsRef.current.push(newPlayer);
                
                // Tell client their ID
                conn.send({ type: 'INIT_ACK', playerId: newPlayerId });
            });

            conn.on('data', (data: any) => {
                if (data.type === 'INPUT') {
                    remoteInputsRef.current[data.playerId] = data.input;
                }
            });
            
            conn.on('close', () => {
                setConnectedPlayersCount(prev => prev - 1);
                setConnectedPeerIds(prev => prev.filter(id => id !== conn.peer));
                // Remove player unit
                unitsRef.current = unitsRef.current.filter(u => u.id !== `player-${conn.peer}`);
            });
        }
    });

    peer.on('error', (err) => {
        console.error("PeerJS Error:", err);
        if (err.type === 'unavailable-id') {
             setMessage("ID da Sala já em uso!");
             setTimeout(onExit, 2000);
        } else {
             setMessage("Erro de Rede");
        }
    });

    return () => {
        // Cleaning up peer is handled in exit logic, but we do strict cleanup here just in case component unmounts unexpectedly
        if (peerRef.current && !peerRef.current.destroyed) {
            // peerRef.current.destroy(); // We do this manually in exit confirm now
        }
    };
  }, []); 

  const handleExitConfirm = () => {
      // Disconnect Logic
      if (peerRef.current) {
          // If host destroys, it sends close event to clients usually.
          peerRef.current.destroy(); 
      }
      onExit();
  };

  // Initialization
  const initGame = useCallback(() => {
    const allClassTypes = Object.values(ClassType);

    // DETERMINE PLAYER CLASS (50% Chance Random, 50% Soldier)
    const playerClass = Math.random() < 0.5 
        ? ClassType.SOLDIER 
        : allClassTypes[Math.floor(Math.random() * allClassTypes.length)];
    const playerStats = CLASS_STATS[playerClass];

    const player: Unit = {
      id: 'player', // Host ID
      type: UnitType.PLAYER,
      classType: playerClass,
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT / 2,
      radius: 15,
      color: '#22c55e',
      hp: playerStats.hp,
      maxHp: playerStats.hp,
      speed: PLAYER_SPEED * playerStats.speedMod,
      angle: 0,
      dead: false,
      weapon: ItemType.WEAPON_PISTOL,
      ammo: -1,
      attackCooldown: 0,
      maxCooldown: WEAPON_STATS[ItemType.WEAPON_PISTOL].cooldown,
      targetId: null,
      reviveKits: 0,
      stunTimer: 0,
      grabbedBy: null,
      skinSeed: Math.random(),
      isInfected: false
    };

    // Bots logic - only added during init. In MP, clients are added dynamically.
    const bots: Unit[] = Array.from({ length: botCount }).map((_, i) => {
      const botClass = Math.random() < 0.5 
          ? ClassType.SOLDIER 
          : allClassTypes[Math.floor(Math.random() * allClassTypes.length)];
      
      const stats = CLASS_STATS[botClass];
      return {
        id: `bot-${i}`,
        type: UnitType.BOT,
        classType: botClass,
        x: CANVAS_WIDTH / 2 + (Math.random() - 0.5) * 100,
        y: CANVAS_HEIGHT / 2 + (Math.random() - 0.5) * 100,
        radius: 15,
        color: '#3b82f6',
        hp: stats.hp,
        maxHp: stats.hp,
        speed: PLAYER_SPEED * stats.speedMod,
        angle: 0,
        dead: false,
        weapon: ItemType.WEAPON_PISTOL,
        ammo: -1,
        attackCooldown: 0,
        maxCooldown: 30,
        targetId: null,
        reviveKits: 0,
        stunTimer: 0,
        grabbedBy: null,
        skinSeed: Math.random(),
        isInfected: false
      };
    });

    unitsRef.current = [player, ...bots];
    itemsRef.current = [];
    projectilesRef.current = [];
    particlesRef.current = [];
    
    // Initial zombies spawn
    const initialZombies = 20 + (botCount * 10);
    statsRef.current = { day: 1, zombiesToSpawn: initialZombies, frame: 0, reviveKitsSpawnedToday: 0, waveTimer: waveDuration * 60 };
    setDay(1);
    setGameOver(false);
    setVictory(false);
    setSpectating(false);
    setIsGrabbed(false);
    setShowReviveSelector(false);
    // Increased Loot Spawn for more bots
    spawnItems(6 + botCount * 4); 
  }, [botCount, waveDuration]);

  const handleHostStartGame = () => {
      setGameStarted(true);
      setMessage("Dia 1 Começou");
      setTimeout(() => setMessage(null), 2000);
      
      // Notify all clients
      connectionsRef.current.forEach(conn => {
          if (conn.open) conn.send({ type: 'GAME_START' });
      });
  };

  const spawnItems = (count: number, forceRevive: boolean = false) => {
    for (let i = 0; i < count; i++) {
      let type = ItemType.WEAPON_PISTOL;
      const r = Math.random();
      
      if (forceRevive) {
        type = ItemType.REVIVE_KIT;
      } else {
        if (r < 0.02) type = ItemType.ITEM_NUKE;
        else if (r < 0.04) type = ItemType.ITEM_AIRSTRIKE;
        else if (r < 0.06) type = ItemType.ITEM_FREEZE;
        else if (r < 0.08) type = ItemType.ITEM_INVINCIBILITY;
        else if (r < 0.10) type = ItemType.ITEM_RAPID_FIRE;
        else if (r < 0.12) type = ItemType.ITEM_MAGNET;
        else if (r < 0.14) type = ItemType.ITEM_UNLIMITED_AMMO;
        else if (r < 0.16) type = ItemType.ITEM_SHIELD;
        else if (r < 0.20) type = ItemType.ITEM_SPEED;
        else if (r < 0.24) type = ItemType.ITEM_DAMAGE;
        else if (r < 0.28) type = ItemType.ITEM_MAXHP;
        else {
          const weapons = Object.keys(WEAPON_STATS) as ItemType[];
          const validWeapons = weapons.filter(w => WEAPON_STATS[w].damage > 0 && w !== ItemType.MEDKIT);
          type = validWeapons[Math.floor(Math.random() * validWeapons.length)];
        }
      }

      itemsRef.current.push({
        id: generateId(),
        x: Math.random() * (CANVAS_WIDTH - 100) + 50,
        y: Math.random() * (CANVAS_HEIGHT - 100) + 50,
        type,
        radius: 14, 
        color: WEAPON_STATS[type]?.color || '#fff',
        claimed: false
      });
    }
  };

  const spawnZombie = (isBoss: boolean = false, overrideVariant?: ZombieVariant, overridePos?: {x: number, y: number}) => {
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = 900 + Math.random() * 300; 
    const player = unitsRef.current.find(u => u.type === UnitType.PLAYER) || unitsRef.current[0];
    const center = player ? { x: player.x, y: player.y } : { x: CANVAS_WIDTH/2, y: CANVAS_HEIGHT/2 };
    
    // --- PROGRESSIVE DIFFICULTY SYSTEM ---
    let availableVariants = ZOMBIE_VARIANTS;
    const currentDay = statsRef.current.day;

    if (currentDay <= 4) {
        // DAY 1-4: Basic Walkers/Crawlers only. Weak.
        availableVariants = ZOMBIE_VARIANTS.filter(v => 
            ['Walker', 'Crawler', 'Rotter', 'Infected'].includes(v.name)
        );
    } else if (currentDay <= 9) {
        // DAY 5-9: Fast runners introduced. No special abilities yet.
        availableVariants = ZOMBIE_VARIANTS.filter(v => 
            !v.hasGun && !v.isMage && !v.isRanged && !v.isGrabber && v.hpMod < 3.0
        );
    } else if (currentDay <= 19) {
        // DAY 10-19: Special abilities appear (Licker, Spitter).
        availableVariants = ZOMBIE_VARIANTS.filter(v => 
            !v.hasGun && !v.isMage
        );
    } else if (currentDay <= 29) {
        // DAY 20-29: Armed zombies start appearing.
        availableVariants = ZOMBIE_VARIANTS.filter(v => 
             !v.isMage && v.name !== 'General Zombie'
        );
    } 
    // DAY 30+: Mages and everything else allowed.

    if (availableVariants.length === 0) availableVariants = ZOMBIE_VARIANTS;

    let variant = overrideVariant || availableVariants[Math.floor(Math.random() * availableVariants.length)];
    
    // Reduce Armed Zombie Rate slightly if randomly chosen
    if (variant.hasGun && !overrideVariant) {
        if (Math.random() < 0.70) {
            const unarmedVariants = availableVariants.filter(v => !v.hasGun);
            if (unarmedVariants.length > 0) {
                variant = unarmedVariants[Math.floor(Math.random() * unarmedVariants.length)];
            }
        }
    }

    const hpMult = (1 + (statsRef.current.day * 0.15)) * (variant.hpMod);
    const x = overridePos ? overridePos.x : center.x + Math.cos(angle) * spawnDist;
    const y = overridePos ? overridePos.y : center.y + Math.sin(angle) * spawnDist;

    unitsRef.current.push({
      id: isBoss ? 'BOSS' : `zombie-${generateId()}`,
      type: isBoss ? UnitType.BOSS : UnitType.ZOMBIE,
      classType: ClassType.SOLDIER,
      x: x,
      y: y,
      radius: isBoss ? 55 : 16 * variant.radiusMod, // Boss bigger
      color: isBoss ? '#9333ea' : variant.color,
      hp: isBoss ? BOSS_BASE_HP : ZOMBIE_BASE_HP * hpMult,
      maxHp: isBoss ? BOSS_BASE_HP : ZOMBIE_BASE_HP * hpMult,
      speed: (isBoss ? BOSS_SPEED : ZOMBIE_SPEED_BASE * variant.speedMod),
      angle: 0,
      dead: false,
      weapon: variant.hasGun && variant.gunType ? variant.gunType : ItemType.WEAPON_PISTOL,
      ammo: 0,
      attackCooldown: 0,
      maxCooldown: isBoss ? 45 : (variant.hasGun ? WEAPON_STATS[variant.gunType || ItemType.WEAPON_PISTOL].cooldown * 2 : 60),
      targetId: null,
      reviveKits: 0,
      variant: isBoss ? undefined : variant,
      stunTimer: 0,
      frozenTimer: 0,
      grabbedBy: null,
      grabTarget: null,
      skinSeed: Math.random(),
      isInfected: false
    });
  };

  const fireProjectile = (unit: Unit, targetX: number, targetY: number, isMageFireball: boolean = false, isSpitterAcid: boolean = false) => {
    if (unit.attackCooldown > 0) return;
    
    // Muzzle flash particle
    const muzzleAngle = Math.atan2(targetY - unit.y, targetX - unit.x);
    if (!isMageFireball && !isSpitterAcid && unit.weapon.indexOf('SWORD') === -1 && unit.weapon.indexOf('CHAINSAW') === -1 && unit.weapon.indexOf('SHURIKEN') === -1) {
        spawnParticle(unit.x + Math.cos(muzzleAngle)*20, unit.y + Math.sin(muzzleAngle)*20, '#fef08a', 2, 'FIRE');
    }

    // Custom Fireball Logic
    if (isMageFireball) {
        playSound('SHOOT');
        const angle = Math.atan2(targetY - unit.y, targetX - unit.x);
        projectilesRef.current.push({
            id: generateId(),
            x: unit.x + Math.cos(angle) * 20,
            y: unit.y + Math.sin(angle) * 20,
            vx: Math.cos(angle) * 7,
            vy: Math.sin(angle) * 7,
            radius: 8,
            color: '#f97316', 
            damage: 30,
            ownerType: UnitType.ZOMBIE,
            life: 120,
            causesStun: true
        });
        unit.attackCooldown = 180;
        return;
    }

    if (isSpitterAcid) {
        playSound('SHOOT');
        const angle = Math.atan2(targetY - unit.y, targetX - unit.x);
        projectilesRef.current.push({
            id: generateId(),
            x: unit.x + Math.cos(angle) * 20,
            y: unit.y + Math.sin(angle) * 20,
            vx: Math.cos(angle) * 8,
            vy: Math.sin(angle) * 8,
            radius: 5,
            color: '#10b981',
            damage: 10,
            ownerType: UnitType.ZOMBIE,
            life: 90,
            causesStun: false
        });
        unit.attackCooldown = 120;
        return;
    }

    playSound('SHOOT');

    const stats = WEAPON_STATS[unit.weapon];
    const zombieSpreadMod = (unit.type === UnitType.ZOMBIE || unit.type === UnitType.BOSS) ? 0.2 : 0;
    const angle = Math.atan2(targetY - unit.y, targetX - unit.x);
    const spreadAngle = angle + (Math.random() - 0.5) * (stats.spread + zombieSpreadMod);
    const count = (unit.weapon === ItemType.WEAPON_SHOTGUN || unit.weapon === ItemType.WEAPON_FLAK_CANNON) ? 5 : (unit.weapon === ItemType.WEAPON_UZI || unit.weapon === ItemType.WEAPON_HYDRA ? 3 : 1);
    const dmgMult = unit.damageBuffTimer && unit.damageBuffTimer > 0 ? 2 : 1;

    let damage = stats.damage;
    if (unit.type === UnitType.ZOMBIE || unit.type === UnitType.BOSS) {
        damage = Math.max(5, Math.ceil(damage * 0.15)); 
    }

    // Screen shake
    if (unit.type === UnitType.PLAYER) {
        if (unit.weapon === ItemType.WEAPON_SHOTGUN || unit.weapon === ItemType.WEAPON_ROCKET || unit.weapon === ItemType.WEAPON_RAILGUN || unit.weapon === ItemType.WEAPON_VOID_CANNON || unit.weapon === ItemType.WEAPON_BLACK_HOLE) {
            cameraRef.current.shake = 5;
        } else {
            cameraRef.current.shake = 1;
        }
    }

    for (let i = 0; i < count; i++) {
       const finalAngle = (count > 1)
        ? angle + (Math.random() - 0.5) * (stats.spread + zombieSpreadMod) 
        : spreadAngle;
       
       projectilesRef.current.push({
        id: generateId(),
        x: unit.x + Math.cos(finalAngle) * (unit.radius + 5),
        y: unit.y + Math.sin(finalAngle) * (unit.radius + 5),
        vx: Math.cos(finalAngle) * (stats.speed !== undefined ? stats.speed : 12),
        vy: Math.sin(finalAngle) * (stats.speed !== undefined ? stats.speed : 12),
        radius: unit.weapon === ItemType.WEAPON_ROCKET || unit.weapon === ItemType.WEAPON_GRENADE_LAUNCHER ? 6 : (unit.weapon === ItemType.WEAPON_VOID_CANNON || unit.weapon === ItemType.WEAPON_BLACK_HOLE ? 12 : 3),
        color: stats.color,
        damage: damage * dmgMult,
        ownerType: unit.isInfected ? UnitType.ZOMBIE : unit.type, // INFECTED PLAYERS SHOOT AS ZOMBIES (FRIENDLY FIRE TO BOTS)
        life: 60 + Math.floor(stats.range / 10),
        isRocket: unit.weapon === ItemType.WEAPON_ROCKET || unit.weapon === ItemType.WEAPON_GRENADE_LAUNCHER || unit.weapon === ItemType.WEAPON_VOID_CANNON,
        isBlackHole: unit.weapon === ItemType.WEAPON_BLACK_HOLE,
        causesStun: false
      });
    }

    let cd = stats.cooldown;
    if (unit.rapidFireTimer && unit.rapidFireTimer > 0) cd = Math.max(2, cd / 2);
    unit.attackCooldown = cd;
  };

  const handleNextDay = () => {
    playSound('REVIVE'); 
    statsRef.current.day += 1;
    statsRef.current.waveTimer = waveDuration * 60;
    setDay(statsRef.current.day);
    setMessage(`Dia ${statsRef.current.day}`);
    setTimeout(() => setMessage(null), 3000);

    const baseZombies = 20 + (botCount * 10);
    statsRef.current.zombiesToSpawn = Math.floor(baseZombies * (1 + statsRef.current.day * 0.25));
    statsRef.current.reviveKitsSpawnedToday = 0;

    // SCALED LOOT: 4 Items per bot added
    const lootCount = 4 + Math.floor(statsRef.current.day * 0.5) + (botCount * 5);
    spawnItems(lootCount);

    let reviveCount = 0;
    for (let i = 0; i < 5; i++) {
        if (Math.random() < 0.25) {
            spawnItems(1, true);
            reviveCount++;
        }
    }
    
    unitsRef.current.forEach(u => {
        if (!u.dead && (u.type === UnitType.PLAYER || u.type === UnitType.BOT)) {
            u.hp = Math.min(u.maxHp, u.hp + 20);
        }
    });

    if (statsRef.current.day === 100) {
      setMessage("CHEFE FINAL CHEGANDO!");
    }
  };

  const handleUnitDeath = (unit: Unit) => {
      // Release any grabbed victim
      if (unit.grabTarget) {
          const victim = unitsRef.current.find(u => u.id === unit.grabTarget);
          if (victim) {
              victim.grabbedBy = null;
              // Player escapes visual feedback
              if (victim.type === UnitType.PLAYER) {
                  setIsGrabbed(false);
                  setMessage("SOLTO!");
                  setTimeout(() => setMessage(null), 1500);
                  playSound('POWERUP');
              }
          }
          unit.grabTarget = null;
      }

      // If already infected (a zombie), they die for real
      if (unit.isInfected) {
          unit.dead = true;
          unit.isInfected = false; // Reset so they can be revived as humans
          spawnParticle(unit.x, unit.y, '#166534', 15, 'BLOOD'); // Green blood
      } else {
          // Human Death
          // 50% chance to turn into a zombie
          if (Math.random() < 0.5) {
             unit.isInfected = true;
             unit.hp = unit.maxHp * 0.8;
             unit.stunTimer = 60; // Brief pause before rising
             spawnParticle(unit.x, unit.y, '#ef4444', 20, 'BLOOD');
             playSound('HIT');
             if (unit.type === UnitType.PLAYER) {
                 setMessage("INFECTADO! VOCÊ VIROU ZUMBI!");
                 setTimeout(() => setMessage(null), 3000);
             }
          } else {
             unit.dead = true;
             spawnParticle(unit.x, unit.y, '#ef4444', 20, 'BLOOD');
          }
      }
  };

  // Main Loop
  useEffect(() => {
    // Stop if game hasn't started yet
    if (!gameStarted) {
        // Just draw the lobby/static scene if needed, or nothing
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if(canvas && ctx) {
            ctx.fillStyle = '#111';
            ctx.fillRect(0,0,canvas.width, canvas.height);
        }
        return; 
    }

    // If client, we don't run the physics loop, we just render and send inputs
    if (multiplayerConfig.isMultiplayer && !multiplayerConfig.isHost) {
        let animationFrameId: number;
        const clientLoop = () => {
             // Send input
             if (connectionsRef.current.length > 0 && connectionsRef.current[0].open) {
                 connectionsRef.current[0].send({
                     type: 'INPUT',
                     playerId: myPlayerId,
                     input: inputsRef.current
                 });
             }
             // Draw what we have from host
             draw();
             animationFrameId = requestAnimationFrame(clientLoop);
        };
        animationFrameId = requestAnimationFrame(clientLoop);
        return () => cancelAnimationFrame(animationFrameId);
    }

    // HOST / SOLO LOOP
    let animationFrameId: number;

    const loop = () => {
      statsRef.current.frame++;
      const { day, frame } = statsRef.current;
      const units = unitsRef.current;
      const items = itemsRef.current;
      const projectiles = projectilesRef.current;
      const particles = particlesRef.current;

      // Update Wave Timer
      statsRef.current.waveTimer--;
      if (statsRef.current.frame % 30 === 0) {
          setWaveTimeLeft(Math.ceil(statsRef.current.waveTimer / 60));
      }
      if (statsRef.current.waveTimer <= 0) handleNextDay();

      // Spawning: Every 5 seconds (300 frames)
      if (statsRef.current.zombiesToSpawn > 0 && frame % 300 === 0) {
          if (day === 100) {
              // BOSS LOGIC: Only spawn boss if not exists
              if (!units.some(u => u.type === UnitType.BOSS)) {
                // Kill all other zombies when boss appears
                units.forEach(u => {
                    if (u.type === UnitType.ZOMBIE) u.dead = true;
                });
                spawnZombie(true);
              }
              statsRef.current.zombiesToSpawn = 0; // Stop regular spawning
          } else {
              // Spawn 5 zombies + 1 for each bot (Batch Spawn)
              const spawnBatch = 5 + botCount;
              for(let i = 0; i < spawnBatch; i++) {
                  if (statsRef.current.zombiesToSpawn > 0) {
                      spawnZombie(false);
                      statsRef.current.zombiesToSpawn--;
                  }
              }
          }
      }

      // PERFORMANCE: Use reduce instead of filter to avoid array allocation
      const enemiesAlive = units.reduce((count, u) => 
        ((u.type === UnitType.ZOMBIE || u.type === UnitType.BOSS) && !u.dead) ? count + 1 : count, 0
      );
      
      if (statsRef.current.zombiesToSpawn <= 0 && enemiesAlive === 0 && !gameOver && !victory && statsRef.current.waveTimer > 0) {
        if (day === 100) setVictory(true);
        else handleNextDay();
      }

      // --- UPDATE PARTICLES ---
      for(let i=particles.length-1; i>=0; i--) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          p.life--;
          p.vx *= 0.95; 
          p.vy *= 0.95;
          p.size *= 0.95; 
          if (p.life <= 0) particles.splice(i, 1);
      }

      // --- UPDATE UNITS ---
      
      // PASSIVE HEALTH REGENERATION (Every 5 seconds / 300 frames)
      if (frame % 300 === 0) {
          units.forEach(u => {
              if ((u.type === UnitType.PLAYER || u.type === UnitType.BOT) && !u.dead && !u.isInfected && !u.grabbedBy) {
                  if (u.hp < u.maxHp) {
                      u.hp = Math.min(u.maxHp, u.hp + 5);
                      spawnParticle(u.x, u.y, '#4ade80', 2, 'SPARK');
                  }
              }
          });
      }

      units.forEach(unit => {
        if (unit.dead) return;

        // Update Timers
        if (unit.speedBuffTimer && unit.speedBuffTimer > 0) unit.speedBuffTimer--;
        if (unit.damageBuffTimer && unit.damageBuffTimer > 0) unit.damageBuffTimer--;
        if (unit.shieldTimer && unit.shieldTimer > 0) unit.shieldTimer--;
        if (unit.rapidFireTimer && unit.rapidFireTimer > 0) unit.rapidFireTimer--;
        if (unit.invincibilityTimer && unit.invincibilityTimer > 0) unit.invincibilityTimer--;
        if (unit.frozenTimer && unit.frozenTimer > 0) { unit.frozenTimer--; return; } // Skip logic if frozen
        if (unit.stunTimer && unit.stunTimer > 0) { unit.stunTimer--; return; }
        
        if (unit.attackCooldown > 0) unit.attackCooldown--;

        const speed = unit.speed * (unit.speedBuffTimer && unit.speedBuffTimer > 0 ? 1.5 : 1);

        // 1. PLAYER LOGIC (Handles Input for Host and Clients)
        if (unit.type === UnitType.PLAYER) {
          // Determine inputs for this unit
          let currentInput = { moveX: 0, moveY: 0, shooting: false };
          
          if (unit.id === 'player') { // Host local input
              currentInput = inputsRef.current;
              // Auto shoot toggle only applies to local player
              if (autoShoot) currentInput.shooting = true;
          } else { // Remote client input
              const remoteInput = remoteInputsRef.current[unit.id];
              if (remoteInput) currentInput = remoteInput;
          }

          if (!unit.grabbedBy) {
              unit.x += currentInput.moveX * speed;
              unit.y += currentInput.moveY * speed;
          } else {
              const grabber = units.find(u => u.id === unit.grabbedBy);
              if (grabber && !grabber.dead) {
                  const angle = Math.atan2(grabber.y - unit.y, grabber.x - unit.x);
                  unit.x += Math.cos(angle) * 1.5; // Dragged towards zombie
                  unit.y += Math.sin(angle) * 1.5;
                  
                  if (dist(unit, grabber) < unit.radius + grabber.radius) {
                      // DAMAGE 5 EVERY 1 SECOND (60 frames)
                      if (frame % 60 === 0) { 
                          unit.hp -= 5; 
                          spawnParticle(unit.x, unit.y, '#ef4444', 3, 'BLOOD');
                          playSound('HIT');
                          if (unit.id === myPlayerId) cameraRef.current.shake = 3;
                          if (unit.hp <= 0) {
                             handleUnitDeath(unit);
                             unit.grabbedBy = null;
                             grabber.grabTarget = null;
                             if (unit.id === myPlayerId) setIsGrabbed(false);
                          }
                      }
                  }
              } else {
                  unit.grabbedBy = null;
                  if (unit.id === myPlayerId) setIsGrabbed(false);
              }
          }

          unit.x = Math.max(unit.radius, Math.min(CANVAS_WIDTH - unit.radius, unit.x));
          unit.y = Math.max(unit.radius, Math.min(CANVAS_HEIGHT - unit.radius, unit.y));

          // Camera Logic (Follow LOCAL player)
          if (unit.id === myPlayerId && !unit.dead) {
              cameraRef.current.x = unit.x - window.innerWidth / 2;
              cameraRef.current.y = unit.y - window.innerHeight / 2;
              // ... shake logic
              if (cameraRef.current.shake > 0) {
                  cameraRef.current.x += (Math.random() - 0.5) * cameraRef.current.shake * 2;
                  cameraRef.current.y += (Math.random() - 0.5) * cameraRef.current.shake * 2;
                  cameraRef.current.shake *= 0.9;
                  if (cameraRef.current.shake < 0.5) cameraRef.current.shake = 0;
              }
              setSpectating(false);
          }

          if (!unit.grabbedBy) {
            let target = null;
            let minDist = WEAPON_STATS[unit.weapon].range;
            units.forEach(other => {
                let isHostile = false;
                if (!unit.isInfected) {
                     isHostile = other.type === UnitType.ZOMBIE || other.type === UnitType.BOSS || other.isInfected;
                } else {
                     isHostile = other.type === UnitType.BOT && !other.isInfected;
                }

                if (isHostile && !other.dead) {
                    const d = dist(unit, other);
                    if (d < minDist) { minDist = d; target = other; }
                }
            });
            if (currentInput.shooting && target) fireProjectile(unit, target.x, target.y);
          }
          
          // HUD Updates for Local Player
          if (unit.id === myPlayerId && frame % 10 === 0) {
              setHudStats({ hp: unit.hp, maxHp: unit.maxHp, ammo: unit.ammo, weapon: unit.weapon, reviveKits: unit.reviveKits });
          }
          if (unit.id === myPlayerId && unit.grabbedBy && !isGrabbed) setIsGrabbed(true);
        }

        // 2. BOT LOGIC
        else if (unit.type === UnitType.BOT) {
          // If Bot is Infected, it behaves like a Zombie
          if (unit.isInfected) {
             // ZOMBIE BOT AI
             let nearestHuman = null;
             let minDist = 9999;
             units.forEach(h => {
                 if (h.type === UnitType.PLAYER && !h.dead && !h.isInfected) { // Attack player
                     const d = dist(unit, h);
                     if (d < minDist) { minDist = d; nearestHuman = h; }
                 }
                 if (h.type === UnitType.BOT && !h.dead && !h.isInfected) { // Attack other bots
                     const d = dist(unit, h);
                     if (d < minDist) { minDist = d; nearestHuman = h; }
                 }
             });
             
             if (nearestHuman) {
                 const angle = Math.atan2(nearestHuman.y - unit.y, nearestHuman.x - unit.x);
                 unit.x += Math.cos(angle) * speed;
                 unit.y += Math.sin(angle) * speed;
                 if (dist(unit, nearestHuman) < unit.radius + nearestHuman.radius + 5) {
                      if (unit.attackCooldown <= 0) {
                          nearestHuman.hp -= 10;
                          unit.attackCooldown = 60;
                          playSound('HIT');
                          spawnParticle(nearestHuman.x, nearestHuman.y, '#ef4444', 3, 'BLOOD');
                          if (nearestHuman.hp <= 0) handleUnitDeath(nearestHuman);
                      }
                 }
             }
             return; // Skip normal bot logic
          }

          // NORMAL BOT LOGIC
          if (unit.grabbedBy) {
               const grabber = units.find(u => u.id === unit.grabbedBy);
               if (grabber && !grabber.dead) {
                  const angle = Math.atan2(grabber.y - unit.y, grabber.x - unit.x);
                  unit.x += Math.cos(angle) * 1.5; 
                  unit.y += Math.sin(angle) * 1.5;
                  
                  // DAMAGE 5 EVERY 1 SECOND (60 frames)
                  if (dist(unit, grabber) < unit.radius + grabber.radius) {
                      if (frame % 60 === 0) {
                          unit.hp -= 5;
                          spawnParticle(unit.x, unit.y, '#ef4444', 3, 'BLOOD');
                          if (unit.hp <= 0) {
                              handleUnitDeath(unit);
                              unit.grabbedBy = null;
                              grabber.grabTarget = null;
                          }
                      }
                  }
               } else {
                   unit.grabbedBy = null;
               }
               return; 
          }

          let moveTarget = { x: unit.x, y: unit.y };
          let shootTarget = null;
          let action = 'IDLE';
          let nearestZombie = null;
          let zombieDist = 9999;
          
          units.forEach(u => {
            const isEnemy = u.type === UnitType.ZOMBIE || u.type === UnitType.BOSS || u.isInfected;
            if (isEnemy && !u.dead) {
              const d = dist(unit, u);
              if (d < zombieDist) { zombieDist = d; nearestZombie = u; }
            }
          });

          // Bots follow the nearest player (any player)
          let nearestPlayer = null;
          let playerDist = 9999;
          units.forEach(p => {
              if (p.type === UnitType.PLAYER) {
                  const d = dist(unit, p);
                  if (d < playerDist) { playerDist = d; nearestPlayer = p; }
              }
          });

          const player = nearestPlayer; // Logic uses generic nearest player
          
          let reviveTarget = null;
          if (unit.reviveKits > 0) {
              if (player && player.dead) reviveTarget = player;
              else reviveTarget = units.find(u => u.type === UnitType.BOT && u.dead);
          }

          if (reviveTarget) {
             const d = dist(unit, reviveTarget);
             moveTarget = { x: reviveTarget.x, y: reviveTarget.y };
             action = 'REVIVE';
             if (d < 40) {
                 reviveTarget.dead = false;
                 reviveTarget.hp = reviveTarget.maxHp * 0.5;
                 reviveTarget.isInfected = false;
                 unit.reviveKits--;
                 playSound('REVIVE');
                 setMessage(reviveTarget.type === UnitType.PLAYER ? "REVIVIDO PELO BOT!" : "Bot Reviveu Aliado");
                 setTimeout(() => setMessage(null), 2000);
             }
          } else {
              let desiredItem = null;
              let minItemDist = 9999;
              items.forEach(item => {
                if (item.claimed) return;
                const d = dist(unit, item);
                let want = false;
                // Removed MEDKIT check
                if (item.type === ItemType.REVIVE_KIT) want = true;
                if ([ItemType.ITEM_DAMAGE, ItemType.ITEM_SHIELD, ItemType.ITEM_NUKE, ItemType.ITEM_MAXHP, ItemType.ITEM_RAPID_FIRE, ItemType.ITEM_INVINCIBILITY, ItemType.ITEM_UNLIMITED_AMMO].includes(item.type)) want = true;
                
                const currentTier = [ItemType.WEAPON_PISTOL].includes(unit.weapon) ? 1 : 
                                    [ItemType.WEAPON_RIFLE, ItemType.WEAPON_SHOTGUN, ItemType.WEAPON_SMG].includes(unit.weapon) ? 2 : 3;
                const itemTier = [ItemType.WEAPON_VOID, ItemType.WEAPON_RAILGUN, ItemType.WEAPON_BIO, ItemType.WEAPON_VOID_CANNON, ItemType.WEAPON_BLACK_HOLE].includes(item.type) ? 4 : 
                                 [ItemType.WEAPON_MINIGUN, ItemType.WEAPON_ROCKET, ItemType.WEAPON_GAUSS, ItemType.WEAPON_ICE_CANNON].includes(item.type) ? 3 : 2;
                if (itemTier > currentTier) want = true;
                
                const rangeLimit = zombieDist < 300 ? 300 : 2500;
                if (want && d < minItemDist && d < rangeLimit) {
                  minItemDist = d;
                  desiredItem = item;
                }
              });

              if (desiredItem) {
                 moveTarget = { x: desiredItem.x, y: desiredItem.y };
                 action = 'LOOT';
              } else {
                 if (nearestZombie && zombieDist < WEAPON_STATS[unit.weapon].range) {
                   shootTarget = nearestZombie;
                   const kiteDist = unit.weapon === ItemType.WEAPON_SHOTGUN ? 150 : 300;
                   if (zombieDist < kiteDist) {
                     const angle = Math.atan2(nearestZombie.y - unit.y, nearestZombie.x - unit.x);
                     moveTarget = { 
                       x: unit.x - Math.cos(angle) * 150 + (Math.random()-0.5)*50, 
                       y: unit.y - Math.sin(angle) * 150 + (Math.random()-0.5)*50
                     };
                     action = 'KITE';
                   } else {
                     action = 'STAND_GROUND'; 
                   }
                 } else {
                   if (player && !player.dead && !player.isInfected) {
                     const d = dist(unit, player);
                     if (d > 450) {
                       moveTarget = { x: player.x + (Math.random()-0.5)*200, y: player.y + (Math.random()-0.5)*200 };
                       action = 'FOLLOW';
                     } else {
                        if (frame % 120 === 0) unit.targetId = `${player.x + (Math.random()-0.5)*600},${player.y + (Math.random()-0.5)*600}`;
                        if (unit.targetId) {
                            const [tx, ty] = unit.targetId.split(',').map(Number);
                            moveTarget = { x: tx, y: ty };
                            action = 'PATROL';
                        }
                     }
                   }
                 }
              }
          }

          if (action !== 'STAND_GROUND') {
            const angle = Math.atan2(moveTarget.y - unit.y, moveTarget.x - unit.x);
            unit.x += Math.cos(angle) * speed;
            unit.y += Math.sin(angle) * speed;
          }

          unit.x = Math.max(unit.radius, Math.min(CANVAS_WIDTH - unit.radius, unit.x));
          unit.y = Math.max(unit.radius, Math.min(CANVAS_HEIGHT - unit.radius, unit.y));

          if (shootTarget) fireProjectile(unit, shootTarget.x, shootTarget.y);
          
          // UPDATED MEDIC LOGIC (Every 5s = 300 frames, 10 HP)
          if (unit.classType === ClassType.MEDIC && frame % 300 === 0) {
            units.forEach(ally => {
              if ((ally.type === UnitType.PLAYER || ally.type === UnitType.BOT) && !ally.dead && !ally.isInfected && dist(unit, ally) < 200) {
                ally.hp = Math.min(ally.maxHp, ally.hp + 10);
                spawnParticle(ally.x, ally.y, '#fff', 2, 'SPARK');
              }
            });
          }
        }

        // 3. ZOMBIE LOGIC
        else if (unit.type === UnitType.ZOMBIE || unit.type === UnitType.BOSS) {
          
          // BOSS ABILITY: SUMMONING (Day 100)
          if (unit.type === UnitType.BOSS && frame % 400 === 0) {
             spawnParticle(unit.x, unit.y, '#9333ea', 20, 'VOID');
             for(let i=0; i<3; i++) spawnZombie(false, ZOMBIE_VARIANTS.find(v => v.name === 'Armored'), {x: unit.x + (Math.random() - 0.5) * 150, y: unit.y + (Math.random() - 0.5) * 150});
             setMessage("O CHEFÃO INVOCOU REFORÇOS!");
             setTimeout(() => setMessage(null), 2000);
          }

          if (unit.variant?.isMage) {
              if (frame % 600 === 0) {
                  for(let i=0; i<5; i++) spawnZombie(false, ZOMBIE_VARIANTS.find(v => v.name === 'Crawler'), {x: unit.x + (Math.random() - 0.5) * 100, y: unit.y + (Math.random() - 0.5) * 100});
              }
              if (unit.attackCooldown <= 0) {
                let nearestHuman = null;
                let minDist = 700;
                units.forEach(h => {
                    // Attack Humans (Bots or Uninfected Player)
                    if ((h.type === UnitType.PLAYER || h.type === UnitType.BOT) && !h.dead && !h.isInfected) {
                        if (h.grabbedBy && h.grabbedBy !== unit.id) return;
                        const d = dist(unit, h);
                        if (d < minDist) { minDist = d; nearestHuman = h; }
                    }
                });
                if (nearestHuman) fireProjectile(unit, nearestHuman.x, nearestHuman.y, true); 
              }
          }

          // ARMED ZOMBIE LOGIC
          if (unit.variant?.hasGun) {
             if (unit.attackCooldown <= 0) {
                 let nearestHuman = null;
                 let minDist = WEAPON_STATS[unit.weapon].range;
                 units.forEach(h => {
                    if ((h.type === UnitType.PLAYER || h.type === UnitType.BOT) && !h.dead && !h.isInfected) {
                        if (h.grabbedBy && h.grabbedBy !== unit.id) return;
                        if (h.grabbedBy) return; 

                        const d = dist(unit, h);
                        if (d < minDist) { minDist = d; nearestHuman = h; }
                    }
                 });
                 if (nearestHuman) {
                     fireProjectile(unit, nearestHuman.x, nearestHuman.y);
                 }
             }
          }

          if (unit.variant?.isRanged && !unit.variant.hasGun) {
              if (unit.attackCooldown <= 0) {
                let nearestHuman = null;
                let minDist = 350; 
                units.forEach(h => {
                    if ((h.type === UnitType.PLAYER || h.type === UnitType.BOT) && !h.dead && !h.isInfected) {
                        if (h.grabbedBy && h.grabbedBy !== unit.id) return;
                        if (h.grabbedBy) return; // Ignore grabbed
                        const d = dist(unit, h);
                        if (d < minDist) { minDist = d; nearestHuman = h; }
                    }
                });
                if (nearestHuman) {
                     fireProjectile(unit, nearestHuman.x, nearestHuman.y, false, true);
                     return; 
                }
              }
          }

          if (unit.variant?.isGrabber) {
              if (unit.grabTarget) {
                   const victim = units.find(u => u.id === unit.grabTarget);
                   if (!victim || victim.dead) unit.grabTarget = null;
                   else return;
              }
              if (unit.attackCooldown <= 0 && !unit.grabTarget) {
                  let nearestHuman = null;
                  let minDist = 250; 
                  units.forEach(h => {
                      if ((h.type === UnitType.PLAYER || h.type === UnitType.BOT) && !h.dead && !h.grabbedBy && (!h.invincibilityTimer || h.invincibilityTimer <= 0) && !h.isInfected) {
                          const d = dist(unit, h);
                          if (d < minDist) { minDist = d; nearestHuman = h; }
                      }
                  });
                  if (nearestHuman) {
                      nearestHuman.grabbedBy = unit.id;
                      unit.grabTarget = nearestHuman.id;
                      unit.attackCooldown = 60;
                      return; 
                  }
              }
          }

          let sepX = 0;
          let sepY = 0;
          units.forEach(other => {
            if (other === unit || (other.type !== UnitType.ZOMBIE && other.type !== UnitType.BOSS)) return;
            const d = dist(unit, other);
            if (d < unit.radius * 2.5) {
                const push = (unit.radius * 2.5 - d) / (unit.radius * 2.5);
                const angle = Math.atan2(unit.y - other.y, unit.x - other.x);
                sepX += Math.cos(angle) * push * 1.5;
                sepY += Math.sin(angle) * push * 1.5;
            }
          });

          let target = null;
          let minDist = 9999;
          
          units.forEach(human => {
            if ((human.type === UnitType.PLAYER || human.type === UnitType.BOT) && !human.dead && !human.isInfected) {
              // Ignore Grabbed Units if not grabbing them myself
              if (human.grabbedBy && human.grabbedBy !== unit.id) return;
              const d = dist(unit, human);
              if (d < minDist) { minDist = d; target = human; }
            }
          });

          if (target) {
            const angle = Math.atan2(target.y - unit.y, target.x - unit.x);
            let moveDir = 1;
            if (unit.variant?.isMage && minDist < 300) moveDir = -1;
            if (unit.variant?.isRanged && minDist < 250) moveDir = -1;
            if (unit.variant?.hasGun && minDist < WEAPON_STATS[unit.weapon].range * 0.7) moveDir = -0.5; // Back up if armed

            unit.x += (Math.cos(angle) * speed * moveDir) + sepX;
            unit.y += (Math.sin(angle) * speed * moveDir) + sepY;

            if (!unit.variant?.isRanged && !unit.variant?.hasGun && minDist < unit.radius + target.radius + 5) {
               if (unit.attackCooldown === 0) {
                 if (target.invincibilityTimer && target.invincibilityTimer > 0) return; // No dmg if invincible

                 let dmg = unit.type === UnitType.BOSS ? 50 : 15;
                 if (target.shieldTimer && target.shieldTimer > 0) dmg = 0;
                 target.hp -= dmg;
                 unit.attackCooldown = 60;
                 if (target.hp <= 0) {
                    handleUnitDeath(target);
                 } else {
                    spawnParticle(target.x, target.y, '#ef4444', 3, 'BLOOD');
                    playSound('HIT'); // Player hit sound
                    cameraRef.current.shake = 3;
                 }
               }
            }
          }
        }
      });

      // --- COLLISIONS ---
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.life--;
        p.x += p.vx;
        p.y += p.vy;

        // Black Hole Logic
        if (p.isBlackHole) {
             units.forEach(u => {
                 if (dist(p, u) < 200 && !u.dead && (u.type === UnitType.ZOMBIE || u.type === UnitType.BOSS || u.isInfected)) {
                     const angle = Math.atan2(p.y - u.y, p.x - u.x);
                     u.x += Math.cos(angle) * 3;
                     u.y += Math.sin(angle) * 3;
                     if (dist(p, u) < 20) {
                         u.hp -= 2;
                         if (u.hp <= 0) u.dead = true;
                     }
                 }
             });
             spawnParticle(p.x, p.y, '#000', 1, 'VOID');
        }

        let hit = false;
        
        // Optimization: Skip collision checks for off-screen projectiles if they are far off
        for (const unit of units) {
          if (unit.dead) continue;
          
          let isEnemy = false;

          if (p.ownerType === UnitType.ZOMBIE) {
               // Hit Humans
               if ((unit.type === UnitType.PLAYER || unit.type === UnitType.BOT) && !unit.isInfected) {
                   isEnemy = true;
               }
          } 
          else if (p.ownerType === UnitType.PLAYER || p.ownerType === UnitType.BOT) {
               // Hit Zombies
               if (unit.type === UnitType.ZOMBIE || unit.type === UnitType.BOSS || unit.isInfected) {
                   isEnemy = true;
               }
          }

          const hitRadius = p.isRocket ? unit.radius + 30 : unit.radius + p.radius;

          if (isEnemy && dist(p, unit) < hitRadius) {
            if (unit.invincibilityTimer && unit.invincibilityTimer > 0) {
                hit = true; break; 
            }

            if (p.isRocket) {
                spawnParticle(p.x, p.y, '#f97316', 15, 'FIRE');
                playSound('EXPLOSION');
                cameraRef.current.shake = 8;
                units.forEach(nearby => {
                    const isNearbyEnemy = (p.ownerType === UnitType.ZOMBIE) 
                        ? ((nearby.type === UnitType.PLAYER || nearby.type === UnitType.BOT) && !nearby.isInfected)
                        : (nearby.type === UnitType.ZOMBIE || nearby.type === UnitType.BOSS || nearby.isInfected);

                    if (isNearbyEnemy && !nearby.dead && dist(p, nearby) < 150) {
                        nearby.hp -= p.damage;
                        if (nearby.hp <= 0) {
                            handleUnitDeath(nearby);
                        }
                    }
                });
            } else {
                unit.hp -= p.damage;
                if (p.causesStun) unit.stunTimer = 120; 
                spawnParticle(p.x, p.y, (unit.type === UnitType.ZOMBIE || unit.isInfected) ? '#10b981' : '#ef4444', 2, 'BLOOD');
                if (unit.hp <= 0) {
                     handleUnitDeath(unit);
                }
            }
            hit = true;
            break;
          }
        }
        if (p.life <= 0 || hit) projectiles.splice(i, 1);
      }

      // Unit vs Item
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        for (const unit of units) {
          if (unit.dead) continue;
          if (unit.type !== UnitType.PLAYER && unit.type !== UnitType.BOT) continue;
          if (unit.isInfected) continue;

          if (dist(unit, item) < unit.radius + item.radius) {
            playSound('POWERUP');
            spawnParticle(item.x, item.y, '#fbbf24', 5, 'SPARK');
            
            // Item Logic
            if (item.type === ItemType.REVIVE_KIT) {
               unit.reviveKits++;
            } else if (item.type === ItemType.ITEM_NUKE) {
               units.forEach(u => {
                   if (u.type === UnitType.ZOMBIE) u.dead = true;
                   if (u.type === UnitType.BOSS) u.hp -= 2000;
                   if (u.isInfected) u.hp -= 2000;
               });
               playSound('EXPLOSION');
               setMessage("OGIVA TÁTICA!");
               setTimeout(() => setMessage(null), 2000);
            } else if (item.type === ItemType.ITEM_SHIELD) {
                unit.shieldTimer = 600; 
            } else if (item.type === ItemType.ITEM_SPEED) {
                unit.speedBuffTimer = 600;
            } else if (item.type === ItemType.ITEM_DAMAGE) {
                unit.damageBuffTimer = 600;
            } else if (item.type === ItemType.ITEM_MAXHP) {
                unit.maxHp += 50;
                unit.hp += 50;
            } else if (item.type === ItemType.ITEM_RAPID_FIRE) {
                unit.rapidFireTimer = 400;
            } else if (item.type === ItemType.ITEM_INVINCIBILITY) {
                unit.invincibilityTimer = 600;
            } else if (item.type === ItemType.ITEM_FREEZE) {
                units.forEach(z => {
                    if (z.type === UnitType.ZOMBIE || z.type === UnitType.BOSS || z.isInfected) z.frozenTimer = 300;
                });
                spawnParticle(unit.x, unit.y, '#bae6fd', 30, 'ICE');
            } else if (item.type === ItemType.ITEM_AIRSTRIKE) {
                for(let k=0; k<10; k++) {
                    const z = units.find(u => (u.type === UnitType.ZOMBIE || u.isInfected) && !u.dead);
                    if (z) { z.dead = true; spawnParticle(z.x, z.y, '#f97316', 10, 'FIRE'); }
                }
                playSound('EXPLOSION');
            } else if (item.type === ItemType.ITEM_MAGNET) {
                items.forEach(it => {
                    it.x = unit.x + (Math.random()-0.5)*50;
                    it.y = unit.y + (Math.random()-0.5)*50;
                });
            } else if (item.type === ItemType.ITEM_UNLIMITED_AMMO) {
                unit.rapidFireTimer = 600;
            } else {
               unit.weapon = item.type;
            }
            items.splice(i, 1);
            break;
          }
        }
      }

      // NETWORK BROADCAST (Host only)
      if (multiplayerConfig.isMultiplayer && multiplayerConfig.isHost && frame % 2 === 0) { // Send at 30fps to reduce load
          const gameState = {
              type: 'STATE',
              units: units.map(u => ({...u})), // Simple clone
              items: items,
              projectiles: projectiles,
              day: day,
              waveTime: waveTimeLeft
          };
          connectionsRef.current.forEach(conn => {
              if (conn.open) conn.send(gameState);
          });
      }

      // Check Local Game Over
      const myUnit = units.find(u => u.id === myPlayerId);
      if (!myUnit && multiplayerConfig.isMultiplayer && !multiplayerConfig.isHost) {
          // I haven't received data yet or I don't exist
      } else if (!myUnit && !multiplayerConfig.isMultiplayer) {
          setGameOver(true);
      }

      const hasSurvivors = units.some(u => (u.type === UnitType.PLAYER || u.type === UnitType.BOT) && !u.dead && !u.isInfected);
      if (!hasSurvivors && !gameOver && !victory) setGameOver(true);

      draw();
      animationFrameId = requestAnimationFrame(loop);
    };

    const draw = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(-cameraRef.current.x, -cameraRef.current.y);

      // Grid (Only draw lines near camera for performance)
      ctx.strokeStyle = '#222';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      const camX = cameraRef.current.x;
      const camY = cameraRef.current.y;
      const viewW = window.innerWidth;
      const viewH = window.innerHeight;
      const buffer = 150; // Draw slightly outside view to prevent pop-in

      // --- DRAW ITEMS WITH ICONS ---
      itemsRef.current.forEach(item => {
        // CULLING
        if (item.x < camX - buffer || item.x > camX + viewW + buffer || item.y < camY - buffer || item.y > camY + viewH + buffer) return;

        // Pulse effect
        const scale = 1 + Math.sin(Date.now() / 200) * 0.1;
        
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `${20 * scale}px Arial`;

        if (item.type === ItemType.REVIVE_KIT) {
             ctx.fillText('🚑', item.x, item.y);
        } else if (item.type === ItemType.MEDKIT) {
             ctx.fillText('❤️', item.x, item.y);
        } else if (item.type === ItemType.ITEM_NUKE) {
             ctx.fillText('☢️', item.x, item.y);
        } else if (item.type === ItemType.ITEM_SHIELD) {
             ctx.fillText('🛡️', item.x, item.y);
        } else if (item.type === ItemType.ITEM_SPEED) {
             ctx.fillText('⚡', item.x, item.y);
        } else if (item.type === ItemType.ITEM_DAMAGE) {
             ctx.fillText('💪', item.x, item.y);
        } else if (item.type === ItemType.WEAPON_VOID) {
             ctx.fillText('🌀', item.x, item.y);
        } else if (item.type === ItemType.ITEM_RAPID_FIRE) {
             ctx.fillText('⏩', item.x, item.y);
        } else if (item.type === ItemType.ITEM_INVINCIBILITY) {
             ctx.fillText('⭐', item.x, item.y);
        } else if (item.type === ItemType.ITEM_FREEZE) {
             ctx.fillText('❄️', item.x, item.y);
        } else if (item.type === ItemType.ITEM_AIRSTRIKE) {
             ctx.fillText('🛩️', item.x, item.y);
        } else if (item.type === ItemType.ITEM_MAGNET) {
             ctx.fillText('🧲', item.x, item.y);
        } else if (item.type === ItemType.ITEM_UNLIMITED_AMMO) {
             ctx.fillText('♾️', item.x, item.y);
        } else if (item.type === ItemType.WEAPON_BLACK_HOLE) {
             ctx.fillText('⚫', item.x, item.y);
        } else if (item.type === ItemType.WEAPON_CHAINSAW) {
             ctx.fillText('🪚', item.x, item.y);
        } else if (item.type === ItemType.WEAPON_ICE_CANNON) {
             ctx.fillText('🧊', item.x, item.y);
        } else {
             // Weapons
             ctx.font = `${16 * scale}px Arial`;
             ctx.beginPath();
             ctx.arc(item.x, item.y, item.radius, 0, Math.PI * 2);
             ctx.fillStyle = '#000';
             ctx.fill();
             ctx.lineWidth = 2;
             ctx.strokeStyle = item.color;
             ctx.stroke();
             ctx.fillStyle = '#fff';
             
             let icon = '🔫';
             if (item.type.includes('SWORD') || item.type.includes('SAW')) icon = '⚔️';
             if (item.type.includes('ROCKET')) icon = '🚀';
             if (item.type.includes('FLAME') || item.type.includes('PYRO')) icon = '🔥';
             
             ctx.fillText(icon, item.x, item.y);
        }
      });

      // --- DRAW PARTICLES ---
      particlesRef.current.forEach(p => {
          // CULLING
          if (p.x < camX - buffer || p.x > camX + viewW + buffer || p.y < camY - buffer || p.y > camY + viewH + buffer) return;

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI*2);
          ctx.fillStyle = p.color;
          ctx.fill();
      });

      // Draw Units
      unitsRef.current.forEach(unit => {
        if (unit.dead && unit.type !== UnitType.PLAYER && unit.type !== UnitType.BOT) return; 

        // CALCULATE OFF-SCREEN POSITION FOR INDICATORS
        let isOffScreen = false;
        let screenX = 0;
        let screenY = 0;
        let angle = 0;
        const cx = camX + viewW / 2;
        const cy = camY + viewH / 2;

        if (unit.x < camX || unit.x > camX + viewW || unit.y < camY || unit.y > camY + viewH) {
            isOffScreen = true;
            const dx = unit.x - cx;
            const dy = unit.y - cy;
            angle = Math.atan2(dy, dx);
            
            // Position at edge of screen (with 30px padding)
            const padding = 30;
            // Calculate edge intersect
            const halfW = (viewW / 2) - padding;
            const halfH = (viewH / 2) - padding;
            
            // Basic edge clamping based on slope
            if (Math.abs(dx * halfH) > Math.abs(dy * halfW)) {
                // Hits left or right edge
                screenX = dx > 0 ? halfW : -halfW;
                screenY = screenX * (dy / dx);
            } else {
                // Hits top or bottom edge
                screenY = dy > 0 ? halfH : -halfH;
                screenX = screenY * (dx / dy);
            }
        }

        // OFF-SCREEN INDICATORS FOR ALLIES
        if ((unit.type === UnitType.PLAYER || unit.type === UnitType.BOT) && !unit.dead && !unit.isInfected && unit.id !== myPlayerId) {
            // Check if offscreen
            if (isOffScreen) {
                ctx.save();
                ctx.translate(cx + screenX, cy + screenY);
                ctx.rotate(angle);
                
                // Draw Arrow
                ctx.beginPath();
                ctx.moveTo(10, 0);
                ctx.lineTo(-10, 10);
                ctx.lineTo(-10, -10);
                ctx.closePath();
                
                // If GRABBED, make it RED and PULSE
                if (unit.grabbedBy) {
                    ctx.fillStyle = `rgba(239, 68, 68, ${0.5 + Math.sin(Date.now()/100) * 0.5})`; // Pulse red
                } else {
                    ctx.fillStyle = unit.type === UnitType.PLAYER ? '#3b82f6' : '#22c55e'; // Blue for P2, Green for Bot
                }
                ctx.fill();

                if (unit.grabbedBy) {
                    ctx.rotate(-angle); // Reset rotation for text
                    ctx.fillStyle = '#ef4444';
                    ctx.font = 'bold 12px Arial';
                    ctx.fillText('SOS', 0, -15);
                }
                
                ctx.restore();
            }
        }
        
        // CULLING
        if (unit.x < camX - buffer || unit.x > camX + viewW + buffer || unit.y < camY - buffer || unit.y > camY + viewH + buffer) return;

        if (unit.grabTarget) {
            const victim = unitsRef.current.find(u => u.id === unit.grabTarget);
            if (victim) {
                ctx.beginPath();
                ctx.moveTo(unit.x, unit.y);
                ctx.lineTo(victim.x, victim.y);
                ctx.strokeStyle = '#be123c';
                ctx.lineWidth = 4;
                ctx.stroke();
            }
        }

        ctx.beginPath();
        ctx.arc(unit.x, unit.y, unit.radius, 0, Math.PI * 2);
        
        // DRAW AS ZOMBIE IF INFECTED
        if (unit.type === UnitType.ZOMBIE || unit.type === UnitType.BOSS || unit.isInfected) {
            let color = unit.color;
            if (unit.isInfected) color = '#65a30d'; // Player/Bot infected color (Green)

            ctx.fillStyle = unit.dead ? '#333' : color;
            if (!unit.dead && unit.skinSeed > 0.5) ctx.fillStyle = color;
            // Frozen effect
            if (unit.frozenTimer && unit.frozenTimer > 0) ctx.fillStyle = '#7dd3fc';
            ctx.fill();

            if (!unit.dead) {
                ctx.fillStyle = '#ef4444';
                ctx.beginPath(); ctx.arc(unit.x - 5, unit.y - 4, 3, 0, Math.PI*2); ctx.fill();
                ctx.beginPath(); ctx.arc(unit.x + 5, unit.y - 4, 3, 0, Math.PI*2); ctx.fill();
            }
        } else {
            let bodyColor = '#d69e76'; 
            let armorColor = '#525252'; 
            
            // Set Class Colors
            switch(unit.classType) {
                case ClassType.MEDIC: armorColor = '#e5e7eb'; break;
                case ClassType.SOLDIER: armorColor = '#15803d'; break;
                case ClassType.TANK: armorColor = '#1e3a8a'; break;
                case ClassType.NINJA: armorColor = '#171717'; break;
                case ClassType.GUARDIAN: armorColor = '#f59e0b'; break;
                case ClassType.BERSERKER: armorColor = '#991b1b'; break;
                case ClassType.SCOUT: armorColor = '#fde047'; break; 
                case ClassType.HEAVY: armorColor = '#57534e'; break;
                case ClassType.SNIPER: armorColor = '#3f6212'; break;
                case ClassType.ENGINEER: armorColor = '#ea580c'; break;
                case ClassType.DEMOLITIONIST: armorColor = '#7f1d1d'; break;
                case ClassType.CYBORG: armorColor = '#06b6d4'; break;
                case ClassType.SCIENTIST: armorColor = '#8b5cf6'; break;
                case ClassType.PALADIN: armorColor = '#fde047'; break;
                case ClassType.ALCHEMIST: armorColor = '#a855f7'; break;
                case ClassType.ASSASSIN: armorColor = '#4c0519'; break;
                case ClassType.COMMANDO: armorColor = '#065f46'; break;
                case ClassType.PRIEST: armorColor = '#f0f9ff'; break;
                default: armorColor = '#525252'; break;
            }

            ctx.fillStyle = bodyColor;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(unit.x, unit.y, unit.radius - 3, 0, Math.PI * 2);
            ctx.fillStyle = armorColor;
            ctx.fill();

            // Highlight Self in Multiplayer
            if (unit.id === myPlayerId) {
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            if (unit.classType === ClassType.MEDIC) {
                 ctx.fillStyle = '#ef4444'; 
                 ctx.fillRect(unit.x - 2, unit.y - 8, 4, 16);
                 ctx.fillRect(unit.x - 8, unit.y - 2, 16, 4);
            } else if (unit.classType === ClassType.TANK) {
                 ctx.strokeStyle = '#000';
                 ctx.lineWidth = 2;
                 ctx.stroke();
            }
        }

        if (unit.shieldTimer && unit.shieldTimer > 0) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 3;
            ctx.stroke();
        }
        if (unit.invincibilityTimer && unit.invincibilityTimer > 0) {
            ctx.strokeStyle = '#fcd34d';
            ctx.lineWidth = 3;
            ctx.stroke();
        }
        if (unit.stunTimer && unit.stunTimer > 0) {
             ctx.strokeStyle = '#eab308';
             ctx.lineWidth = 3;
             ctx.stroke();
        }

        if (!unit.dead) {
           const hpPct = Math.max(0, unit.hp / unit.maxHp);
           ctx.fillStyle = 'red';
           ctx.fillRect(unit.x - 12, unit.y - unit.radius - 10, 24, 4);
           ctx.fillStyle = unit.isInfected ? '#a3e635' : '#0f0'; // Green for zombies?
           ctx.fillRect(unit.x - 12, unit.y - unit.radius - 10, 24 * hpPct, 4);
           
           if (unit.isInfected && unit.type === UnitType.PLAYER) {
               ctx.fillStyle = 'white';
               ctx.font = '10px Arial';
               ctx.fillText("ZUMBI", unit.x - 18, unit.y - unit.radius - 14);
           }
           // Name tag for multiplayer
           if (unit.type === UnitType.PLAYER) {
                ctx.fillStyle = 'white';
                ctx.font = '10px Arial';
                ctx.fillText(unit.id === myPlayerId ? "VOCÊ" : "P2", unit.x - 10, unit.y - unit.radius - 16);
           }
           
           // GRABBED INDICATOR (ON SCREEN)
           if (unit.grabbedBy) {
               ctx.fillStyle = '#ef4444';
               ctx.font = 'bold 16px Arial';
               ctx.fillText("SOS", unit.x - 16, unit.y - unit.radius - 24);
               ctx.beginPath();
               ctx.strokeStyle = '#ef4444';
               ctx.lineWidth = 2;
               ctx.arc(unit.x, unit.y, unit.radius + 5 + Math.sin(Date.now()/100)*3, 0, Math.PI * 2);
               ctx.stroke();
           }
        }
        
        if (unit.dead) {
           ctx.fillStyle = 'white';
           ctx.font = '12px Arial';
           ctx.fillText("MORTO", unit.x-14, unit.y+4);
        }
      });

      projectilesRef.current.forEach(p => {
        // CULLING
        if (p.x < camX - buffer || p.x > camX + viewW + buffer || p.y < camY - buffer || p.y > camY + viewH + buffer) return;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      });

      ctx.restore();
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [gameOver, victory, botCount, initGame, autoShoot, multiplayerConfig.isHost, multiplayerConfig.isMultiplayer, multiplayerConfig.roomId, myPlayerId, gameStarted]);

  const handleJoystickMove = (x: number, y: number) => {
    inputsRef.current.moveX = x;
    inputsRef.current.moveY = y;
  };

  const handleJoystickStop = () => {
    inputsRef.current.moveX = 0;
    inputsRef.current.moveY = 0;
  };

  const handleReviveClick = () => {
    const dead = unitsRef.current.filter(u => u.type === UnitType.BOT && u.dead);
    if (dead.length === 0) {
        setMessage("Ninguém para reviver!");
        setTimeout(() => setMessage(null), 1500);
        return;
    }
    setDeadBots(dead);
    setShowReviveSelector(true);
  };

  const reviveBot = (botId: string) => {
      const player = unitsRef.current.find(u => u.id === myPlayerId);
      const target = unitsRef.current.find(u => u.id === botId);
      
      if (player && player.reviveKits > 0 && target && target.dead) {
          player.reviveKits--;
          target.dead = false;
          target.hp = target.maxHp * 0.5;
          target.isInfected = false;
          playSound('REVIVE');
          setMessage("Bot Revivido!");
          setTimeout(() => setMessage(null), 2000);
          setHudStats(prev => ({ ...prev, reviveKits: player.reviveKits })); // Update UI immediately
      }
      setShowReviveSelector(false);
  };

  return (
    <div className="fixed inset-0 bg-black overflow-hidden touch-none no-select">
      
      {/* EXIT CONFIRMATION MODAL */}
      {showExitConfirm && (
          <div className="absolute inset-0 bg-black/80 z-[100] flex flex-col items-center justify-center p-6">
              <div className="bg-neutral-800 border border-red-500 rounded-xl p-6 max-w-sm w-full text-center shadow-2xl">
                  <Skull className="w-12 h-12 text-red-500 mx-auto mb-4" />
                  <h3 className="text-2xl font-bold text-white mb-2">SAIR DA PARTIDA?</h3>
                  <p className="text-gray-300 mb-6">
                      {multiplayerConfig.isHost && multiplayerConfig.isMultiplayer 
                        ? "Você é o Host. Se sair, a sala será fechada para todos." 
                        : "Você será desconectado da partida."}
                  </p>
                  <div className="flex gap-4">
                      <button 
                          onClick={() => setShowExitConfirm(false)}
                          className="flex-1 py-3 bg-neutral-700 rounded-lg font-bold text-white hover:bg-neutral-600"
                      >
                          CANCELAR
                      </button>
                      <button 
                          onClick={handleExitConfirm}
                          className="flex-1 py-3 bg-red-600 rounded-lg font-bold text-white hover:bg-red-700"
                      >
                          SAIR
                      </button>
                  </div>
              </div>
          </div>
      )}

      {/* LOBBY SCREEN OVERLAY */}
      {!gameStarted && multiplayerConfig.isMultiplayer && (
          <div className="absolute inset-0 bg-neutral-900 z-50 flex flex-col items-center justify-center p-8">
              <div className="max-w-md w-full bg-neutral-800 rounded-xl p-6 border border-neutral-700 shadow-2xl">
                  <h2 className="text-3xl font-bold text-center mb-6 text-blue-500 font-mono">
                      SALA DE ESPERA
                  </h2>
                  
                  <div className="mb-6 bg-black/40 p-4 rounded-lg flex flex-col items-center">
                      <span className="text-gray-400 text-xs mb-1">CÓDIGO DA SALA</span>
                      <div className="text-4xl font-mono font-bold text-white tracking-widest flex items-center gap-3">
                          {multiplayerConfig.roomId}
                      </div>
                      {multiplayerConfig.isHost && (
                          <p className="text-xs text-blue-400 mt-2">Compartilhe este código com seus amigos</p>
                      )}
                  </div>

                  <div className="mb-8">
                      <h3 className="text-sm font-bold text-gray-400 mb-2 flex items-center gap-2">
                          <Users className="w-4 h-4" /> JOGADORES ({connectedPlayersCount}/4)
                      </h3>
                      <div className="space-y-2">
                          <div className="bg-neutral-700 p-3 rounded flex items-center gap-3 border border-green-500/50">
                              <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
                              <span className="font-bold text-white">HOST (Você)</span>
                          </div>
                          {connectedPeerIds.map((pid, idx) => (
                              <div key={pid} className="bg-neutral-700 p-3 rounded flex items-center gap-3 border border-blue-500/50">
                                  <div className="w-3 h-3 rounded-full bg-blue-500 animate-pulse" />
                                  <span className="text-white">Jogador {idx + 2}</span>
                              </div>
                          ))}
                          {Array.from({length: 3 - connectedPeerIds.length}).map((_, i) => (
                              <div key={i} className="bg-neutral-800 p-3 rounded flex items-center gap-3 border border-dashed border-gray-700">
                                  <div className="w-3 h-3 rounded-full bg-gray-600" />
                                  <span className="text-gray-500 italic">Vazio</span>
                              </div>
                          ))}
                      </div>
                  </div>

                  {multiplayerConfig.isHost ? (
                      <button
                          onClick={handleHostStartGame}
                          className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-4 rounded-xl flex items-center justify-center gap-2 text-xl shadow-lg transition-all"
                      >
                          <PlayCircle className="w-6 h-6" /> INICIAR PARTIDA
                      </button>
                  ) : (
                      <div className="text-center p-4 bg-yellow-900/20 border border-yellow-700/50 rounded-lg">
                          <p className="text-yellow-500 font-bold animate-pulse">Aguardando o Host iniciar...</p>
                      </div>
                  )}

                  <button 
                      onClick={() => setShowExitConfirm(true)}
                      className="w-full mt-4 py-3 text-gray-400 hover:text-white transition-colors"
                  >
                      Sair da Sala
                  </button>
              </div>
          </div>
      )}

      <canvas
        ref={canvasRef}
        width={window.innerWidth}
        height={window.innerHeight}
        className="block"
        onTouchStart={() => {
            if (!audioCtx) playSound('HIT'); // Init audio context on interaction
        }}
        onClick={() => {
            if (!audioCtx) playSound('HIT');
        }}
      />

      {/* HUD - Only Show if Game Started */}
      {gameStarted && (
      <div className="absolute top-0 left-0 right-0 p-4 pointer-events-none flex justify-between items-start">
         <div className="flex flex-col gap-2">
            <div className={`flex items-center gap-2 bg-black/60 p-2 rounded-lg backdrop-blur-sm border ${hudStats.hp < 30 ? 'border-red-500 animate-pulse' : 'border-green-900/50'} text-green-400`}>
               <Heart className="w-5 h-5 fill-current" />
               <span className="font-bold text-xl">{Math.ceil(hudStats.hp)}/{hudStats.maxHp}</span>
            </div>
            <div className="flex items-center gap-2 bg-black/60 p-2 rounded-lg text-yellow-400 backdrop-blur-sm border border-yellow-900/50">
               <Zap className="w-5 h-5 fill-current" />
               <span className="font-bold text-sm">{hudStats.weapon.replace('WEAPON_', '')}</span>
            </div>
         </div>
         
         <div className="flex flex-col items-end gap-2">
             <div className="flex items-center gap-2 bg-black/60 p-2 rounded-lg text-white backdrop-blur-sm border border-gray-600">
                <Timer className="w-5 h-5" />
                <span className="font-mono text-xl">{waveTimeLeft}s</span>
             </div>
             {multiplayerConfig.isMultiplayer && (
               <div className="bg-blue-900/80 text-white px-2 py-1 rounded-lg text-xs flex flex-col items-end border border-blue-500">
                   <div className="flex items-center gap-1 font-bold">
                       <Wifi className="w-3 h-3" /> SALA: {multiplayerConfig.roomId}
                   </div>
                   <div className="flex items-center gap-1 opacity-75">
                        <Users className="w-3 h-3" /> {connectedPlayersCount}/4
                   </div>
               </div>
             )}
             <div className="bg-red-900/80 text-white px-4 py-2 rounded-lg font-mono text-2xl font-bold border border-red-500 shadow-lg mt-2">
               DIA {day}
             </div>
             {day === 100 && (
                 <div className="text-purple-400 font-bold animate-pulse">CHEFE ATIVO</div>
             )}
         </div>
      </div>
      )}

      {/* Message Overlay */}
      {message && gameStarted && (
        <div className="absolute top-1/4 left-0 right-0 text-center pointer-events-none z-20">
          <span className="inline-block bg-black/70 text-white px-6 py-2 rounded-full text-xl font-bold animate-bounce border border-white/20">
            {message}
          </span>
        </div>
      )}

      {/* REVIVE MODAL */}
      {showReviveSelector && (
          <div className="absolute inset-0 bg-black/80 z-50 flex flex-col items-center justify-center p-4">
              <div className="bg-gray-800 border border-gray-600 rounded-xl p-6 w-full max-w-sm">
                  <div className="flex justify-between items-center mb-4">
                      <h3 className="text-white font-bold text-xl flex items-center gap-2">
                          <Syringe className="text-green-400" /> Reviver Bot
                      </h3>
                      <button onClick={() => setShowReviveSelector(false)} className="text-gray-400 hover:text-white">
                          <X />
                      </button>
                  </div>
                  <div className="space-y-2">
                      {deadBots.map(bot => (
                          <button 
                              key={bot.id}
                              onClick={() => reviveBot(bot.id)}
                              className="w-full bg-gray-700 hover:bg-gray-600 text-white p-3 rounded-lg flex justify-between items-center border border-gray-500 active:bg-green-700 active:border-green-500 transition-colors"
                          >
                              <span className="font-bold capitalize">{bot.classType.toLowerCase()} Bot</span>
                              <span className="text-xs bg-red-900 text-red-200 px-2 py-1 rounded">MORTO</span>
                          </button>
                      ))}
                      {deadBots.length === 0 && <p className="text-gray-400 text-center italic">Nenhum bot morto.</p>}
                  </div>
              </div>
          </div>
      )}

      {/* GRABBED ALERT (Replaced Button) */}
      {isGrabbed && !gameOver && (
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center pointer-events-none">
              <p className="text-red-500 font-black text-4xl animate-pulse mb-4 text-shadow-black">AGARRADO!</p>
              <div className="bg-red-900/80 p-4 rounded-xl border border-red-500 text-center">
                  <Skull className="w-12 h-12 text-white mx-auto mb-2 animate-bounce" />
                  <p className="text-white font-bold text-xl">ESPERE AJUDA!</p>
                  <p className="text-white/70 text-sm">Dano: 5/s</p>
              </div>
          </div>
      )}

      {/* Spectator Overlay */}
      {spectating && !gameOver && (
          <div className="absolute inset-x-0 bottom-20 flex flex-col items-center gap-4 z-40 pointer-events-auto">
             <div className="bg-red-900/90 text-white px-6 py-3 rounded-xl border border-red-500 flex flex-col items-center">
                <div className="flex items-center gap-2 mb-2">
                    <Eye className="w-6 h-6 animate-pulse" />
                    <span className="font-bold text-xl">VOCÊ MORREU</span>
                </div>
                <p className="text-sm text-gray-300">Espere um bot te reviver.</p>
             </div>
             
             <div className="flex gap-4">
                 <button className="bg-gray-800 text-white px-6 py-3 rounded-lg border border-gray-600 opacity-50 cursor-not-allowed">
                     Espectador...
                 </button>
                 <button 
                    onClick={() => {
                        setGameOver(false);
                        setVictory(false);
                        setDay(1);
                        initGame();
                    }}
                    className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg border border-red-500 font-bold flex items-center gap-2 shadow-lg active:scale-95"
                 >
                     <RefreshCcw className="w-5 h-5" />
                     DESISTIR E REINICIAR
                 </button>
             </div>
          </div>
      )}

      {/* Controls (Mobile Friendly) - Hide if Spectating or Grabbed */}
      {!gameOver && !victory && !spectating && !isGrabbed && gameStarted && (
        <>
          <Joystick onMove={handleJoystickMove} onStop={handleJoystickStop} />
          
          <div className="absolute bottom-8 right-8 flex flex-col gap-4">
             {/* REVIVE BUTTON (Only if kits > 0) */}
             {hudStats.reviveKits > 0 && (
                <button
                  className="w-16 h-16 rounded-full bg-green-600 border-2 border-green-400 flex items-center justify-center shadow-lg active:scale-95 transition-all mb-4 relative"
                  onClick={handleReviveClick}
                >
                  <Syringe className="w-8 h-8 text-white" />
                  <span className="absolute -top-2 -right-2 bg-red-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center border border-white">
                      {hudStats.reviveKits}
                  </span>
                </button>
             )}

            <button
              className={`w-16 h-16 rounded-full border-2 flex items-center justify-center shadow-lg active:scale-95 transition-all ${autoShoot ? 'bg-yellow-600 border-yellow-400' : 'bg-gray-800 border-gray-600'}`}
              onClick={() => setAutoShoot(!autoShoot)}
            >
              <Target className={`w-8 h-8 ${autoShoot ? 'text-white' : 'text-gray-400'}`} />
            </button>
            
            <button
              className="w-20 h-20 bg-red-600 rounded-full border-4 border-red-800 flex items-center justify-center shadow-lg active:scale-95 active:bg-red-700 transition-transform"
              onTouchStart={() => { inputsRef.current.shooting = true; }}
              onTouchEnd={() => { inputsRef.current.shooting = false; }}
              onMouseDown={() => { inputsRef.current.shooting = true; }}
              onMouseUp={() => { inputsRef.current.shooting = false; }}
            >
              <Crosshair className="w-10 h-10 text-white" />
            </button>
          </div>
          
          <button 
             onClick={() => setShowExitConfirm(true)}
             className="absolute top-4 right-1/2 translate-x-1/2 bg-gray-800/80 p-2 rounded-full text-white border border-gray-600"
          >
            {multiplayerConfig.isMultiplayer ? <LogOut className="w-6 h-6" /> : <Pause className="w-6 h-6" />}
          </button>
        </>
      )}

      {/* Game Over / Victory Screen */}
      {(gameOver || victory) && (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-50 animate-fade-in">
          {victory ? (
             <div className="text-center">
                 <Shield className="w-24 h-24 text-yellow-500 mx-auto mb-4" />
                 <h2 className="text-5xl font-bold text-yellow-500 mb-2">VITÓRIA!</h2>
                 <p className="text-white text-xl mb-8">Você sobreviveu 100 Dias e derrotou a Horda.</p>
             </div>
          ) : (
             <div className="text-center">
                 <Skull className="w-24 h-24 text-red-600 mx-auto mb-4" />
                 <h2 className="text-5xl font-bold text-red-600 mb-2">FIM DE JOGO</h2>
                 <p className="text-gray-400 text-xl mb-8">Você sobreviveu até o Dia {day}</p>
             </div>
          )}
          
          <div className="flex gap-4">
            <button
              onClick={handleExitConfirm}
              className="bg-gray-700 hover:bg-gray-600 text-white py-3 px-8 rounded-xl font-bold text-lg"
            >
              Menu Principal
            </button>
            <button
              onClick={() => {
                 setGameOver(false);
                 setVictory(false);
                 setDay(1);
                 initGame();
                 // If host, restart immediately for everyone logic is complex, simpler to just restart local logic
                 setGameStarted(true); 
              }}
              className="bg-red-600 hover:bg-red-700 text-white py-3 px-8 rounded-xl font-bold text-lg"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Game;