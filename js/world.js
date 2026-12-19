// World layout, biomes, obstacles, decorations, classes, and enemy blueprints
window.WORLD = (() => {
  const WIDTH = 2400;
  const HEIGHT = 1800;

  // Color palettes for clay chicks (classic matches the user's yellow clay chick photo!)
  const CHICK_PALETTES = {
    classic:  { body: '#F5D826', shade: '#D6AF0E', light: '#FFF29C', wing: '#E9C61C', outline: '#5C4507' },
    peach:    { body: '#FFB86C', shade: '#DE8E3F', light: '#FFE0BA', wing: '#F5A552', outline: '#6B3D12' },
    mint:     { body: '#7EE8A8', shade: '#4EC27E', light: '#C8FCD9', wing: '#65D993', outline: '#1E5B37' },
    sky:      { body: '#7CCBFF', shade: '#4BA4E0', light: '#CBEBFF', wing: '#64BCEF', outline: '#1D4D73' },
    lavender: { body: '#C8A2FF', shade: '#9A72DB', light: '#E9DBFF', wing: '#B58BF2', outline: '#482B78' },
    cream:    { body: '#FFF3D1', shade: '#DECBA0', light: '#FFFFFF', wing: '#F2E3B8', outline: '#665736' }
  };

  const CLASSES = {
    knight: {
      name: 'Caballero',
      icon: '⚔️',
      specialIcon: '🌀',
      specialName: 'Giro Pluma',
      maxHp: 130,
      speed: 225,
      atk: 20,
      atkCd: 0.36,
      specialCd: 4.5,
      dashCd: 2.0,
      range: 64
    },
    mage: {
      name: 'Mago',
      icon: '✨',
      specialIcon: '💚',
      specialName: 'Aura Cura',
      maxHp: 100,
      speed: 220,
      atk: 17,
      atkCd: 0.42,
      specialCd: 6.0,
      dashCd: 2.1,
      range: 340
    },
    archer: {
      name: 'Arquero',
      icon: '🏹',
      specialIcon: '🌰',
      specialName: 'Ráfaga',
      maxHp: 105,
      speed: 245,
      atk: 15,
      atkCd: 0.28,
      specialCd: 4.2,
      dashCd: 1.7,
      range: 380
    }
  };

  // Safe village hub (center-south)
  const VILLAGE = { x: 1200, y: 1260, r: 290 };
  const CAMPFIRE = { x: 1200, y: 1260, r: 30 };
  const SHOP_NPC = { x: 1050, y: 1180, r: 28, name: 'Gallo Herrero' };
  const ELDER_NPC = { x: 1350, y: 1185, r: 26, name: 'Abuelo Pollo' };
  const BOSS_ARENA = { x: 1200, y: 360, r: 270 };

  // Deterministic pseudo-random helper so both Host and Guest render the exact same trees/flowers!
  function mulberry32(seed) {
    return function () {
      let t = (seed += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(20261219);
  const obstacles = [];
  const props = []; // non-colliding flowers, pebbles, grass tufts, stone tiles

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  // Generate trees and rocks avoiding village, roads, and boss arena center
  function inRoad(x, y) {
    // North-south road from village to boss arena
    if (Math.abs(x - 1200) < 62 && y > 420 && y < 1300) return true;
    // West-east road from meadow to forest
    if (Math.abs(y - 1260) < 58 && x > 320 && x < 2080) return true;
    return false;
  }

  for (let i = 0; i < 95; i++) {
    const x = 90 + rand() * (WIDTH - 180);
    const y = 90 + rand() * (HEIGHT - 180);
    if (dist(x, y, VILLAGE.x, VILLAGE.y) < VILLAGE.r + 35) continue;
    if (dist(x, y, BOSS_ARENA.x, BOSS_ARENA.y) < BOSS_ARENA.r + 45) continue;
    if (inRoad(x, y)) continue;
    let tooClose = false;
    for (const o of obstacles) {
      if (dist(x, y, o.x, o.y) < 88) { tooClose = true; break; }
    }
    if (tooClose) continue;

    const isNorth = y < 650;
    const isEast = x > 1520;
    const kind = isNorth ? (rand() < 0.6 ? 'rock' : 'pine') : isEast ? (rand() < 0.72 ? 'pine' : 'rock') : (rand() < 0.7 ? 'tree' : 'rock');
    const r = kind === 'rock' ? 24 + rand() * 12 : 26 + rand() * 10;
    obstacles.push({ x, y, r, kind });
  }

  // Village decorative fence posts
  const fenceAngles = [-2.55, -2.25, -1.95, -1.2, -0.9, -0.6, 0.5, 0.85, 1.2, 1.95, 2.3, 2.65];
  for (const a of fenceAngles) {
    obstacles.push({
      x: VILLAGE.x + Math.cos(a) * (VILLAGE.r - 12),
      y: VILLAGE.y + Math.sin(a) * (VILLAGE.r - 12),
      r: 14,
      kind: 'post'
    });
  }

  // Boss arena stone pillars
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.35;
    if (Math.abs(a - Math.PI / 2) < 0.5) continue; // keep entrance open
    obstacles.push({
      x: BOSS_ARENA.x + Math.cos(a) * (BOSS_ARENA.r - 18),
      y: BOSS_ARENA.y + Math.sin(a) * (BOSS_ARENA.r - 18),
      r: 22,
      kind: 'pillar'
    });
  }

  // Flowers, grass tufts, mushrooms
  for (let i = 0; i < 260; i++) {
    const x = 60 + rand() * (WIDTH - 120);
    const y = 60 + rand() * (HEIGHT - 120);
    const type = rand() < 0.45 ? 'flower' : rand() < 0.8 ? 'grass' : 'pebble';
    const colors = ['#FFF59D', '#FF8A80', '#FFCC80', '#B3E5FC', '#FFFFFF'];
    props.push({
      x,
      y,
      type,
      color: colors[Math.floor(rand() * colors.length)],
      size: 4 + rand() * 5
    });
  }

  // Enemy spawn zones
  const SPAWN_ZONES = [
    // West Meadow - Slimes & Worms
    { x: 520, y: 1200, r: 290, types: ['slime', 'slime', 'worm'], maxCount: 6 },
    { x: 540, y: 740, r: 260, types: ['slime', 'worm', 'spiky'], maxCount: 5 },
    // East Forest - Fox Cubs & Spiky Hedgehogs
    { x: 1880, y: 1200, r: 280, types: ['fox', 'spiky', 'slime'], maxCount: 6 },
    { x: 1860, y: 720, r: 270, types: ['fox', 'fox', 'spiky'], maxCount: 6 }
  ];

  const ENEMY_TYPES = {
    slime: {
      name: 'Slime Verde',
      hp: 45,
      atk: 9,
      speed: 78,
      r: 19,
      xp: 18,
      gold: 8,
      color: '#5ED96A',
      shade: '#38A845',
      aggro: 240
    },
    worm: {
      name: 'Gusano Bravo',
      hp: 60,
      atk: 12,
      speed: 98,
      r: 18,
      xp: 25,
      gold: 11,
      color: '#F27D9B',
      shade: '#C44D6D',
      aggro: 260
    },
    spiky: {
      name: 'Erizo Pinchón',
      hp: 95,
      atk: 16,
      speed: 88,
      r: 22,
      xp: 36,
      gold: 16,
      color: '#9B7EDE',
      shade: '#6F52B3',
      aggro: 270
    },
    fox: {
      name: 'Zorrillo Veloz',
      hp: 85,
      atk: 18,
      speed: 138,
      r: 21,
      xp: 42,
      gold: 19,
      color: '#EB6D2F',
      shade: '#BA4713',
      aggro: 300
    },
    boss: {
      name: 'Rey Zorro de Plastilina',
      hp: 650,
      atk: 26,
      speed: 125,
      r: 46,
      xp: 220,
      gold: 120,
      color: '#E8531E',
      shade: '#A8320B',
      aggro: 380,
      isBoss: true
    }
  };

  function getZoneName(x, y) {
    if (dist(x, y, VILLAGE.x, VILLAGE.y) < VILLAGE.r + 30) return '🏡 Aldea del Nido';
    if (dist(x, y, BOSS_ARENA.x, BOSS_ARENA.y) < BOSS_ARENA.r + 60) return '👑 Colina del Rey Zorro';
    if (x < 980) return '🌿 Pradera de Slimes';
    if (x > 1420) return '🌲 Bosque Zorrillo';
    return '🛤️ Camino del Norte';
  }

  return {
    WIDTH,
    HEIGHT,
    CHICK_PALETTES,
    CLASSES,
    VILLAGE,
    CAMPFIRE,
    SHOP_NPC,
    ELDER_NPC,
    BOSS_ARENA,
    obstacles,
    props,
    SPAWN_ZONES,
    ENEMY_TYPES,
    getZoneName
  };
})();
