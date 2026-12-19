// Core Authoritative Real-Time Co-op Wave RPG Engine for Pollo Quest
window.GAME = (() => {
  const W = window.WORLD;
  const R = window.RENDERER;
  const S = window.SFX;
  const N = window.NET;

  const EMOTES = {
    '1': '🐤 ¡Pío!',
    '2': '🆘 ¡Ayuda!',
    '3': '⚔️ ¡Vamos!',
    '4': '💛'
  };

  let canvas, ctx, mmCanvas, mmCtx;
  let running = false;
  let lastTime = 0;
  let simTime = 0;
  let netSyncTimer = 0;
  let inputSyncTimer = 0;
  let nextEntityId = 1;

  let localId = 'p1';
  let mode = 'solo'; // 'solo' | 'host' | 'guest'
  let onHudUpdate = null;
  let onToast = null;

  const cam = { x: 800, y: 900 };

  const localInput = {
    dx: 0,
    dy: 0,
    aimAngle: Math.PI / 2,
    attack: false,
    special: false,
    dash: false
  };

  const guestInput = {
    dx: 0,
    dy: 0,
    aimAngle: Math.PI / 2,
    attack: false,
    special: false,
    dash: false
  };

  let state = createEmptyState();
  let spawnQueue = [];
  let spawnTimer = 0;

  function createEmptyState() {
    return {
      players: {},
      enemies: [],
      projectiles: [],
      loot: [],
      effects: [],
      wave: 0,
      phase: 'intermission', // 'intermission' | 'wave'
      waveTotal: 0,
      waveRemaining: 0,
      bossTier: 1,
      failedWave: false,
      questText: '¡Preparados! Mejora tu pollito o pulsa "Comenzar Oleada 1"'
    };
  }

  function createPlayer(id, profile, spawnX, spawnY) {
    const cls = W.CLASSES[profile.cls] ? profile.cls : 'knight';
    const def = W.CLASSES[cls];
    return {
      id,
      name: (profile.name || 'Pollito').slice(0, 14),
      cls,
      colorKey: profile.colorKey || 'classic',
      hat: profile.hat || 'none',
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      r: 20,
      aimAngle: Math.PI / 2,
      walkPhase: 0,
      isMoving: false,
      hp: def.maxHp,
      maxHp: def.maxHp,
      lvl: 1,
      xp: 0,
      xpNext: 60,
      gold: 0,
      upgAtk: 0,
      upgHp: 0,
      upgSpd: 0,
      upgCdr: 0,
      atkCd: 0,
      specialCd: 0,
      dashCd: 0,
      dashTime: 0,
      attackAnim: 0,
      hurtFlash: 0,
      invuln: 0,
      downed: false,
      reviveProgress: 0,
      emote: null,
      emoteTimer: 0
    };
  }

  function init(canvasEl, minimapEl, callbacks = {}) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    mmCanvas = minimapEl;
    mmCtx = mmCanvas.getContext('2d');
    onHudUpdate = callbacks.onHudUpdate || null;
    onToast = callbacks.onToast || null;

    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function start(newMode, profile) {
    mode = newMode;
    state = createEmptyState();
    spawnQueue = [];
    spawnTimer = 0;
    simTime = 0;
    nextEntityId = 1;

    if (mode === 'guest') {
      localId = 'p2';
      state.players.p2 = createPlayer('p2', profile, W.VILLAGE.x + 68, W.VILLAGE.y + 92);
    } else {
      localId = 'p1';
      state.players.p1 = createPlayer('p1', profile, W.VILLAGE.x - 68, W.VILLAGE.y + 92);
    }

    const me = state.players[localId];
    if (me) {
      cam.x = me.x - canvas.width / 2;
      cam.y = me.y - canvas.height / 2;
    }

    if (!running) {
      running = true;
      lastTime = performance.now();
      requestAnimationFrame(loop);
    }
  }

  function addGuestPlayer(profile) {
    if (mode !== 'host') return;
    const host = state.players.p1;
    const sx = host ? host.x + 56 : W.VILLAGE.x + 68;
    const sy = host ? host.y : W.VILLAGE.y + 92;
    state.players.p2 = createPlayer('p2', profile, sx, sy);
    if (host && host.lvl > 1) {
      state.players.p2.lvl = host.lvl;
      state.players.p2.maxHp += (host.lvl - 1) * 18;
      state.players.p2.hp = state.players.p2.maxHp;
      state.players.p2.xpNext = host.xpNext;
      state.players.p2.gold = Math.max(host.gold, state.wave * 25);
    }
    toast(`🐣 ¡${state.players.p2.name} se unió al equipo!`);
    S.chirp();
  }

  function removeGuestPlayer() {
    if (state.players.p2) {
      toast(`👋 ${state.players.p2.name} salió de la sala.`);
      delete state.players.p2;
    }
  }

  // ===== Wave System =====
  function buildWaveQueue(waveNum, playerCount) {
    const queue = [];
    const coopExtra = playerCount > 1 ? 2 : 0;

    if (waveNum === 1) {
      for (let i = 0; i < 5 + coopExtra; i++) queue.push('slime');
    } else if (waveNum === 2) {
      for (let i = 0; i < 5 + coopExtra; i++) queue.push('slime');
      for (let i = 0; i < 3; i++) queue.push('worm');
    } else if (waveNum === 3) {
      for (let i = 0; i < 4; i++) queue.push('slime');
      for (let i = 0; i < 4 + coopExtra; i++) queue.push('worm');
      for (let i = 0; i < 3; i++) queue.push('spiky');
    } else if (waveNum === 4) {
      for (let i = 0; i < 3; i++) queue.push('worm');
      for (let i = 0; i < 4 + coopExtra; i++) queue.push('spiky');
      for (let i = 0; i < 4; i++) queue.push('fox');
    } else if (waveNum % 5 === 0) {
      // Boss Wave every 5 waves!
      const bossCount = waveNum >= 15 ? 2 : 1;
      for (let i = 0; i < bossCount; i++) queue.push('boss');
      const escortCount = Math.min(14, 3 + Math.floor(waveNum * 0.7) + coopExtra);
      const escortPool = ['worm', 'spiky', 'fox', 'fox'];
      for (let i = 0; i < escortCount; i++) {
        queue.push(escortPool[i % escortPool.length]);
      }
    } else {
      const total = Math.min(34, 6 + waveNum * 2 + coopExtra);
      const pool = waveNum < 8
        ? ['slime', 'worm', 'worm', 'spiky', 'spiky', 'fox', 'fox']
        : ['worm', 'spiky', 'spiky', 'fox', 'fox', 'fox'];
      for (let i = 0; i < total; i++) {
        queue.push(pool[Math.floor(Math.random() * pool.length)]);
      }
    }

    // Shuffle non-boss enemies so composition feels lively, keep boss early
    for (let i = queue.length - 1; i > 0; i--) {
      if (queue[i] === 'boss') continue;
      const j = Math.floor(Math.random() * (i + 1));
      if (queue[j] === 'boss') continue;
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    return queue;
  }

  function startNextWave() {
    if (mode === 'guest') {
      N.send({ type: 'startWave' });
      return;
    }
    if (state.phase !== 'intermission') return;

    state.wave += 1;
    state.phase = 'wave';
    state.failedWave = false;
    state.bossTier = Math.max(1, Math.ceil(state.wave / 5));

    const playerCount = Math.max(1, Object.keys(state.players).length);
    spawnQueue = buildWaveQueue(state.wave, playerCount);
    state.waveTotal = spawnQueue.length;
    state.waveRemaining = spawnQueue.length;
    spawnTimer = 0.25;

    // Spawn an immediate first batch so action starts right away
    const initialBatch = Math.min(3, spawnQueue.length);
    for (let i = 0; i < initialBatch; i++) {
      spawnWaveEnemy(spawnQueue.shift());
    }

    const isBossWave = state.wave % 5 === 0;
    if (isBossWave) {
      toast(`👑 ¡OLEADA JEFE ${state.wave}! ¡El Rey Zorro de Plastilina ha llegado!`);
      playSfx('bossRoar');
    } else {
      toast(`⚔️ ¡Comienza la Oleada ${state.wave}! (${state.waveTotal} enemigos)`);
      playSfx('chirp');
    }
  }

  function spawnWaveEnemy(type) {
    const def = W.ENEMY_TYPES[type];
    if (!def) return;

    const playerCount = Math.max(1, Object.keys(state.players).length);
    const w = state.wave;
    const hpMult = (1 + (w - 1) * 0.22) * (playerCount > 1 ? 1.25 : 1);
    const atkMult = 1 + (w - 1) * 0.14;
    const spdMult = 1 + Math.min(0.45, (w - 1) * 0.035);
    const rewardMult = 1 + (w - 1) * 0.12;

    // Spawn around a perimeter ring outside the village so enemies march in from all sides
    const angle = Math.random() * Math.PI * 2;
    const dist = def.isBoss ? 430 : 410 + Math.random() * 140;
    const x = Math.max(80, Math.min(W.WIDTH - 80, W.VILLAGE.x + Math.cos(angle) * dist));
    const y = Math.max(80, Math.min(W.HEIGHT - 80, W.VILLAGE.y + Math.sin(angle) * dist));

    const maxHp = Math.round(def.hp * hpMult);
    state.enemies.push({
      id: nextEntityId++,
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      r: def.r,
      hp: maxHp,
      maxHp,
      atk: Math.round(def.atk * atkMult),
      speed: def.speed * spdMult,
      xpVal: Math.round(def.xp * rewardMult),
      goldVal: Math.round(def.gold * rewardMult),
      atkCd: 0.6,
      specialCd: def.isBoss ? 4.2 : 0,
      telegraph: 0,
      telegraphRadius: 155,
      hurtFlash: 0,
      isBoss: !!def.isBoss
    });
  }

  function completeWave() {
    state.phase = 'intermission';
    state.projectiles = state.projectiles.filter((pr) => pr.ownerId !== 'enemy');
    const bonusGold = 20 + state.wave * 10;

    for (const p of Object.values(state.players)) {
      p.downed = false;
      p.reviveProgress = 0;
      p.hp = p.maxHp;
      p.gold += bonusGold;
      hostAddEffect({ kind: 'ring', x: p.x, y: p.y, r: 78, color: '#FFE44D', dur: 0.7 });
      hostAddEffect({ kind: 'text', x: p.x, y: p.y - 34, text: `+${bonusGold} 🌽 BONUS`, color: '#FFE44D', size: 17, dur: 1.3 });
    }

    toast(`🎉 ¡Oleada ${state.wave} completada! +${bonusGold} 🌽 · ¡Mejora antes de la Oleada ${state.wave + 1}!`);
    playSfx('victory');
  }

  function toast(msg, broadcast = true) {
    if (onToast) onToast(msg);
    if (broadcast && mode === 'host') {
      N.send({ type: 'toast', msg });
    }
  }

  function triggerEmote(key) {
    const text = EMOTES[key];
    if (!text) return;
    S.chirp();
    if (mode === 'guest') {
      N.send({ type: 'emote', key });
      return;
    }
    applyEmote(localId, key);
  }

  function applyEmote(pid, key) {
    const p = state.players[pid];
    const text = EMOTES[key];
    if (!p || !text) return;
    p.emote = { text };
    p.emoteTimer = 2.6;
  }

  function getUpgradeCost(p, kind) {
    if (kind === 'atk') return 25 + p.upgAtk * 20;
    if (kind === 'hp') return 25 + p.upgHp * 20;
    if (kind === 'spd') return 30 + p.upgSpd * 25;
    if (kind === 'cdr') return 35 + (p.upgCdr || 0) * 30;
    if (kind === 'heal') return 15;
    return 999;
  }

  function buyUpgrade(kind) {
    if (mode === 'guest') {
      N.send({ type: 'buy', kind });
      return;
    }
    applyUpgrade(localId, kind);
  }

  function applyUpgrade(pid, kind) {
    const p = state.players[pid];
    if (!p) return;
    if (state.phase !== 'intermission') {
      if (pid === localId) toast('🔒 Mejora disponible al terminar la oleada.', false);
      return;
    }
    const cost = getUpgradeCost(p, kind);
    if (p.gold < cost) {
      if (pid === localId) toast('🌽 ¡No tienes suficiente Maíz Dorado!', false);
      return;
    }
    p.gold -= cost;
    if (kind === 'atk') {
      p.upgAtk++;
      hostAddEffect({ kind: 'text', x: p.x, y: p.y - 30, text: '+5 ATQ ⚔️', color: '#FFE44D', dur: 1.0 });
    } else if (kind === 'hp') {
      p.upgHp++;
      p.maxHp += 25;
      p.hp = p.maxHp;
      hostAddEffect({ kind: 'text', x: p.x, y: p.y - 30, text: '+25 VIDA ❤️', color: '#7EFF9B', dur: 1.0 });
    } else if (kind === 'spd') {
      p.upgSpd++;
      hostAddEffect({ kind: 'text', x: p.x, y: p.y - 30, text: '+VEL 🪽', color: '#7CE8FF', dur: 1.0 });
    } else if (kind === 'cdr') {
      p.upgCdr = (p.upgCdr || 0) + 1;
      hostAddEffect({ kind: 'text', x: p.x, y: p.y - 30, text: '-RECARGA ⚡', color: '#D1A3FF', dur: 1.0 });
    } else if (kind === 'heal') {
      for (const pl of Object.values(state.players)) {
        pl.downed = false;
        pl.reviveProgress = 0;
        pl.hp = pl.maxHp;
        hostAddEffect({ kind: 'ring', x: pl.x, y: pl.y, r: 58, color: '#6EF087', dur: 0.5 });
      }
      toast(`🥣 ¡${p.name} usó una Semilla Mágica! Equipo curado.`);
    }
    playSfx('heal');
  }

  // ===== Network Message Receiver =====
  function handleNetMessage(msg) {
    if (!msg || !msg.type) return;
    if (mode === 'host') {
      if (msg.type === 'join') {
        addGuestPlayer(msg.profile || {});
      } else if (msg.type === 'input') {
        Object.assign(guestInput, msg.input);
      } else if (msg.type === 'emote') {
        applyEmote('p2', msg.key);
        S.chirp();
      } else if (msg.type === 'buy') {
        applyUpgrade('p2', msg.kind);
      } else if (msg.type === 'startWave') {
        startNextWave();
      }
    } else if (mode === 'guest') {
      if (msg.type === 'state') {
        applyHostSnapshot(msg.snapshot);
      } else if (msg.type === 'toast') {
        toast(msg.msg, false);
      } else if (msg.type === 'sfx') {
        if (S[msg.name]) S[msg.name]();
      } else if (msg.type === 'full') {
        toast('La sala ya está llena (máximo 2 pollos).', false);
      }
    }
  }

  function applyHostSnapshot(snap) {
    const nextPlayers = {};
    for (const [id, sp] of Object.entries(snap.players)) {
      const prev = state.players[id];
      if (prev) {
        sp.x = prev.x + (sp.x - prev.x) * 0.55;
        sp.y = prev.y + (sp.y - prev.y) * 0.55;
      }
      nextPlayers[id] = sp;
    }
    state.players = nextPlayers;

    const prevEnemies = new Map(state.enemies.map((e) => [e.id, e]));
    state.enemies = snap.enemies.map((se) => {
      const prev = prevEnemies.get(se.id);
      if (prev) {
        se.x = prev.x + (se.x - prev.x) * 0.55;
        se.y = prev.y + (se.y - prev.y) * 0.55;
      }
      return se;
    });

    state.projectiles = snap.projectiles;
    state.loot = snap.loot;
    if (snap.newEffects && snap.newEffects.length) {
      for (const fx of snap.newEffects) state.effects.push(fx);
    }
    state.wave = snap.wave;
    state.phase = snap.phase;
    state.waveTotal = snap.waveTotal;
    state.waveRemaining = snap.waveRemaining;
    state.bossTier = snap.bossTier;
    state.failedWave = snap.failedWave;
    state.questText = snap.questText;
  }

  let pendingEffectsForGuest = [];
  function hostAddEffect(fx) {
    const full = { age: 0, dur: 0.4, ...fx };
    state.effects.push(full);
    if (mode === 'host') pendingEffectsForGuest.push(full);
  }

  function playSfx(name) {
    if (S[name]) S[name]();
    if (mode === 'host') N.send({ type: 'sfx', name });
  }

  // ===== Simulation Step (Host & Solo) =====
  function updateSimulation(dt) {
    const players = Object.values(state.players);

    // 1. Update Players
    for (const p of players) {
      const inp = p.id === 'p1' ? localInput : guestInput;
      updatePlayer(p, inp, dt);
    }

    // 2. Co-op Revive & All-Downed Wave Retry
    const p1 = state.players.p1;
    const p2 = state.players.p2;
    if (p1 && p2) {
      checkRevive(p1, p2, dt);
      checkRevive(p2, p1, dt);
    }
    const allDown = players.length > 0 && players.every((p) => p.downed);
    if (allDown) {
      const failedNum = state.wave;
      state.enemies = [];
      state.projectiles = [];
      spawnQueue = [];
      state.phase = 'intermission';
      state.wave = Math.max(0, state.wave - 1);
      state.failedWave = true;
      for (const p of players) {
        p.downed = false;
        p.reviveProgress = 0;
        p.hp = p.maxHp;
        p.x = W.VILLAGE.x + (p.id === 'p1' ? -68 : 68);
        p.y = W.VILLAGE.y + 92;
      }
      toast(`💀 ¡Cayeron en la Oleada ${failedNum}! Mejoren su equipo e inténtenlo de nuevo.`);
      playSfx('hurt');
    }

    // 3. Campfire Healing (fast during intermission, gentle during waves)
    const healRate = state.phase === 'intermission' ? 85 : 10;
    for (const p of players) {
      if (!p.downed && p.hp < p.maxHp) {
        if (Math.hypot(p.x - W.CAMPFIRE.x, p.y - W.CAMPFIRE.y) < 120) {
          p.hp = Math.min(p.maxHp, p.hp + healRate * dt);
        }
      }
    }

    // 4. Wave Spawning & Completion Check
    if (state.phase === 'wave') {
      if (spawnQueue.length > 0) {
        spawnTimer -= dt;
        const interval = Math.max(0.35, 0.85 - state.wave * 0.04);
        if (spawnTimer <= 0 && state.enemies.length < 18) {
          spawnTimer = interval;
          spawnWaveEnemy(spawnQueue.shift());
        }
      }
      state.waveRemaining = state.enemies.length + spawnQueue.length;
      if (state.waveRemaining === 0) {
        completeWave();
      }
    } else {
      state.waveRemaining = 0;
    }

    // 5. Update Projectiles & Enemies
    updateProjectiles(dt);
    updateEnemies(dt);

    // 6. Loot Pickup
    for (let i = state.loot.length - 1; i >= 0; i--) {
      const item = state.loot[i];
      item.age += dt;
      if (item.age > 40) { state.loot.splice(i, 1); continue; }
      for (const p of players) {
        if (p.downed) continue;
        const d = Math.hypot(p.x - item.x, p.y - item.y);
        if (d < 110) {
          item.x += ((p.x - item.x) / (d || 1)) * 260 * dt;
          item.y += ((p.y - item.y) / (d || 1)) * 260 * dt;
        }
        if (d < 26) {
          if (item.kind === 'gold') {
            for (const pl of players) pl.gold += item.val;
            hostAddEffect({ kind: 'text', x: item.x, y: item.y - 10, text: `+${item.val} 🌽`, color: '#FFE44D', dur: 0.75 });
            playSfx('coin');
          } else if (item.kind === 'heart') {
            p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.3));
            hostAddEffect({ kind: 'text', x: p.x, y: p.y - 20, text: '+VIDA ❤️', color: '#7EFF9B', dur: 0.75 });
            playSfx('heal');
          }
          state.loot.splice(i, 1);
          break;
        }
      }
    }

    // 7. Wave Banner Text
    const nextNum = state.wave + 1;
    if (state.phase === 'wave') {
      if (state.wave % 5 === 0) {
        state.questText = `👑 OLEADA JEFE ${state.wave} · Enemigos restantes: ${state.waveRemaining}/${state.waveTotal}`;
      } else {
        state.questText = `🌊 Oleada ${state.wave} · Enemigos restantes: ${state.waveRemaining}/${state.waveTotal}`;
      }
    } else if (state.failedWave) {
      state.questText = `🛠️ Mejora tu pollito y pulsa para reintentar la Oleada ${nextNum}`;
    } else if (state.wave === 0) {
      state.questText = '🏡 ¡Listos! Pulsa "Comenzar Oleada 1" cuando estén preparados';
    } else {
      const bossHint = nextNum % 5 === 0 ? ' (¡JEFE! 👑)' : '';
      state.questText = `🎉 ¡Oleada ${state.wave} superada! Mejora y comienza la Oleada ${nextNum}${bossHint}`;
    }
  }

  function checkRevive(downedPlayer, helper, dt) {
    if (!downedPlayer.downed || helper.downed) {
      if (downedPlayer.downed) downedPlayer.reviveProgress = Math.max(0, downedPlayer.reviveProgress - dt * 0.35);
      return;
    }
    const d = Math.hypot(downedPlayer.x - helper.x, downedPlayer.y - helper.y);
    if (d < 68) {
      downedPlayer.reviveProgress += dt / 2.2;
      if (downedPlayer.reviveProgress >= 1) {
        downedPlayer.downed = false;
        downedPlayer.reviveProgress = 0;
        downedPlayer.hp = Math.round(downedPlayer.maxHp * 0.65);
        downedPlayer.invuln = 1.5;
        hostAddEffect({ kind: 'ring', x: downedPlayer.x, y: downedPlayer.y, r: 58, color: '#6EF087', dur: 0.55 });
        toast(`💛 ¡${helper.name} revivió a ${downedPlayer.name}!`);
        playSfx('heal');
      }
    } else {
      downedPlayer.reviveProgress = Math.max(0, downedPlayer.reviveProgress - dt * 0.3);
    }
  }

  function updatePlayer(p, inp, dt) {
    const def = W.CLASSES[p.cls];
    if (p.atkCd > 0) p.atkCd = Math.max(0, p.atkCd - dt);
    if (p.specialCd > 0) p.specialCd = Math.max(0, p.specialCd - dt);
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.dashTime > 0) p.dashTime = Math.max(0, p.dashTime - dt);
    if (p.attackAnim > 0) p.attackAnim = Math.max(0, p.attackAnim - dt * 4.5);
    if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt * 4);
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.emoteTimer > 0) {
      p.emoteTimer -= dt;
      if (p.emoteTimer <= 0) p.emote = null;
    }

    if (p.downed) {
      p.isMoving = false;
      return;
    }

    p.aimAngle = inp.aimAngle;
    const mag = Math.hypot(inp.dx, inp.dy);
    const spdMult = 1 + p.upgSpd * 0.12;
    const cdrMult = Math.max(0.4, Math.pow(0.88, p.upgCdr || 0));
    let speed = def.speed * spdMult;

    if (inp.dash && p.dashCd <= 0) {
      p.dashCd = (def.dashCd / (1 + p.upgSpd * 0.08)) * cdrMult;
      p.dashTime = 0.18;
      p.invuln = Math.max(p.invuln, 0.24);
      const da = mag > 0.1 ? Math.atan2(inp.dy, inp.dx) : p.aimAngle;
      p.vx = Math.cos(da) * speed * 2.7;
      p.vy = Math.sin(da) * speed * 2.7;
      hostAddEffect({ kind: 'ring', x: p.x, y: p.y + 8, r: 30, color: '#FFF29C', dur: 0.28 });
      playSfx('dash');
      inp.dash = false;
    }

    if (p.dashTime > 0) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.isMoving = true;
      p.walkPhase += dt * 14;
    } else if (mag > 0.05) {
      const nx = inp.dx / Math.max(1, mag);
      const ny = inp.dy / Math.max(1, mag);
      p.x += nx * speed * dt;
      p.y += ny * speed * dt;
      p.isMoving = true;
      p.walkPhase += dt * 8.5 * spdMult;
    } else {
      p.isMoving = false;
    }

    resolveWorldCollision(p);

    if (inp.attack && p.atkCd <= 0) {
      p.atkCd = def.atkCd;
      p.attackAnim = 1;
      const dmg = def.atk + (p.lvl - 1) * 4 + p.upgAtk * 5;
      if (p.cls === 'knight') {
        playSfx('swing');
        hostAddEffect({ kind: 'slash', x: p.x, y: p.y, angle: p.aimAngle, r: 52, dur: 0.22 });
        meleeHit(p, dmg, 72, 1.35);
      } else if (p.cls === 'mage') {
        playSfx('magic');
        spawnProjectile(p.id, 'magic', p.x + Math.cos(p.aimAngle) * 20, p.y + Math.sin(p.aimAngle) * 20, p.aimAngle, 430, dmg, 9, 0.9);
      } else if (p.cls === 'archer') {
        playSfx('shoot');
        spawnProjectile(p.id, 'seed', p.x + Math.cos(p.aimAngle) * 20, p.y + Math.sin(p.aimAngle) * 20, p.aimAngle, 560, dmg, 7, 0.8);
      }
    }

    if (inp.special && p.specialCd <= 0) {
      p.specialCd = def.specialCd * cdrMult;
      p.attackAnim = 1;
      const baseDmg = def.atk + (p.lvl - 1) * 4 + p.upgAtk * 5;
      if (p.cls === 'knight') {
        playSfx('swing');
        hostAddEffect({ kind: 'ring', x: p.x, y: p.y, r: 105, color: '#FFE44D', dur: 0.4 });
        meleeHit(p, Math.round(baseDmg * 1.9), 110, Math.PI * 2);
      } else if (p.cls === 'mage') {
        playSfx('heal');
        hostAddEffect({ kind: 'ring', x: p.x, y: p.y, r: 155, color: '#6EF087', dur: 0.65 });
        for (const ally of Object.values(state.players)) {
          if (Math.hypot(ally.x - p.x, ally.y - p.y) < 165) {
            if (ally.downed) {
              ally.downed = false;
              ally.reviveProgress = 0;
              ally.hp = Math.round(ally.maxHp * 0.5);
            } else {
              const healAmt = Math.round(ally.maxHp * 0.35 + p.lvl * 6);
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
              hostAddEffect({ kind: 'text', x: ally.x, y: ally.y - 26, text: `+${healAmt} 💚`, color: '#7EFF9B', dur: 0.9 });
            }
          }
        }
        meleeHit(p, Math.round(baseDmg * 1.2), 145, Math.PI * 2);
      } else if (p.cls === 'archer') {
        playSfx('shoot');
        for (let i = -2; i <= 2; i++) {
          spawnProjectile(p.id, 'seed', p.x, p.y, p.aimAngle + i * 0.16, 580, Math.round(baseDmg * 0.95), 7, 0.85);
        }
      }
      inp.special = false;
    }
  }

  function meleeHit(attacker, dmg, range, coneHalfAngle) {
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      const dx = e.x - attacker.x;
      const dy = e.y - attacker.y;
      const d = Math.hypot(dx, dy);
      if (d > range + e.r) continue;
      if (coneHalfAngle < Math.PI) {
        const ang = Math.atan2(dy, dx);
        let diff = ang - attacker.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) > coneHalfAngle) continue;
      }
      damageEnemy(e, dmg, dx / (d || 1), dy / (d || 1));
    }
  }

  function spawnProjectile(ownerId, kind, x, y, angle, speed, dmg, r, life) {
    state.projectiles.push({
      id: nextEntityId++,
      ownerId,
      kind,
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      dmg,
      r,
      life
    });
  }

  function updateProjectiles(dt) {
    for (let i = state.projectiles.length - 1; i >= 0; i--) {
      const pr = state.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;

      let remove = pr.life <= 0 || pr.x < 20 || pr.x > W.WIDTH - 20 || pr.y < 20 || pr.y > W.HEIGHT - 20;

      if (!remove) {
        for (const o of W.obstacles) {
          if (Math.hypot(pr.x - o.x, pr.y - o.y) < pr.r + o.r * 0.8) {
            remove = true;
            break;
          }
        }
      }

      if (!remove && pr.ownerId !== 'enemy') {
        for (const e of state.enemies) {
          if (Math.hypot(pr.x - e.x, pr.y - e.y) < pr.r + e.r) {
            const sp = Math.hypot(pr.vx, pr.vy) || 1;
            damageEnemy(e, pr.dmg, pr.vx / sp, pr.vy / sp);
            remove = true;
            break;
          }
        }
      } else if (!remove && pr.ownerId === 'enemy') {
        for (const p of Object.values(state.players)) {
          if (!p.downed && Math.hypot(pr.x - p.x, pr.y - p.y) < pr.r + p.r) {
            damagePlayer(p, pr.dmg);
            remove = true;
            break;
          }
        }
      }

      if (remove) state.projectiles.splice(i, 1);
    }
  }

  function damageEnemy(e, dmg, kx, ky) {
    e.hp -= dmg;
    e.hurtFlash = 1;
    const kb = e.isBoss ? 4 : 18;
    e.x += kx * kb;
    e.y += ky * kb;
    hostAddEffect({ kind: 'text', x: e.x, y: e.y - e.r - 4, text: `-${dmg}`, color: '#FFF3A8', dur: 0.65 });
    playSfx('hit');

    if (e.hp <= 0) {
      const idx = state.enemies.indexOf(e);
      if (idx !== -1) state.enemies.splice(idx, 1);
      onEnemyKilled(e);
    }
  }

  function onEnemyKilled(e) {
    const def = W.ENEMY_TYPES[e.type];
    for (let i = 0; i < (e.isBoss ? 18 : 7); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 110;
      hostAddEffect({
        kind: 'particle',
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: e.isBoss ? 9 : 5,
        color: def.color,
        dur: 0.55
      });
    }

    const xpGain = e.xpVal || def.xp;
    const goldGain = e.goldVal || def.gold;

    for (const p of Object.values(state.players)) {
      p.xp += xpGain;
      while (p.xp >= p.xpNext) {
        p.xp -= p.xpNext;
        p.lvl++;
        p.xpNext = Math.round(p.xpNext * 1.45);
        p.maxHp += 18;
        p.hp = p.maxHp;
        hostAddEffect({ kind: 'ring', x: p.x, y: p.y, r: 75, color: '#FFE44D', dur: 0.7 });
        hostAddEffect({ kind: 'text', x: p.x, y: p.y - 34, text: `¡NIVEL ${p.lvl}! ⭐`, color: '#FFE44D', size: 18, dur: 1.3 });
        playSfx('levelUp');
      }
    }

    state.loot.push({
      id: nextEntityId++,
      kind: 'gold',
      x: e.x + (Math.random() - 0.5) * 18,
      y: e.y + (Math.random() - 0.5) * 18,
      val: goldGain,
      age: 0
    });
    if (Math.random() < (e.isBoss ? 1 : 0.25)) {
      state.loot.push({
        id: nextEntityId++,
        kind: 'heart',
        x: e.x + (Math.random() - 0.5) * 28,
        y: e.y + (Math.random() - 0.5) * 28,
        val: 1,
        age: 0
      });
    }
  }

  function damagePlayer(p, dmg) {
    if (p.downed || p.invuln > 0) return;
    p.hp = Math.max(0, p.hp - dmg);
    p.hurtFlash = 1;
    p.invuln = 0.55;
    hostAddEffect({ kind: 'text', x: p.x, y: p.y - 24, text: `-${dmg}`, color: '#FF6E66', dur: 0.7 });
    playSfx('hurt');

    if (p.hp <= 0) {
      p.downed = true;
      p.reviveProgress = 0;
      if (Object.keys(state.players).length > 1) {
        toast(`💫 ¡${p.name} cayó aturdido! Acércate a él para revivirlo.`);
      }
    }
  }

  function updateEnemies(dt) {
    const alivePlayers = Object.values(state.players).filter((p) => !p.downed);

    for (const e of state.enemies) {
      if (e.hurtFlash > 0) e.hurtFlash = Math.max(0, e.hurtFlash - dt * 4);
      if (e.atkCd > 0) e.atkCd -= dt;

      // In wave mode, all enemies actively hunt the nearest alive player!
      let target = null;
      let bestDist = Infinity;
      for (const p of alivePlayers) {
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }

      if (e.isBoss) {
        updateBossAI(e, target, bestDist, dt);
      } else if (target) {
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const d = bestDist || 1;
        e.x += (dx / d) * e.speed * dt;
        e.y += (dy / d) * e.speed * dt;
        if (d < e.r + target.r + 4 && e.atkCd <= 0) {
          e.atkCd = 1.0;
          damagePlayer(target, e.atk);
        }
      }

      resolveWorldCollision(e);
    }
  }

  function updateBossAI(boss, target, dist, dt) {
    if (!target) return;

    if (boss.telegraph > 0) {
      boss.telegraph -= dt;
      if (boss.telegraph <= 0) {
        playSfx('bossRoar');
        hostAddEffect({ kind: 'ring', x: boss.x, y: boss.y, r: boss.telegraphRadius, color: '#FF5722', dur: 0.5 });
        for (const p of Object.values(state.players)) {
          if (!p.downed && Math.hypot(p.x - boss.x, p.y - boss.y) < boss.telegraphRadius) {
            damagePlayer(p, Math.round(boss.atk * 1.35));
          }
        }
        const orbs = 6 + Math.min(6, state.bossTier * 2);
        for (let i = 0; i < orbs; i++) {
          const a = (i / orbs) * Math.PI * 2 + simTime;
          spawnProjectile('enemy', 'fire', boss.x, boss.y, a, 250, Math.round(boss.atk * 0.8), 10, 1.9);
        }
      }
      return;
    }

    boss.specialCd -= dt;
    if (boss.specialCd <= 0 && dist < 380) {
      boss.specialCd = Math.max(3.2, 5.2 - state.bossTier * 0.35);
      boss.telegraph = 1.0;
      return;
    }

    const dx = target.x - boss.x;
    const dy = target.y - boss.y;
    const d = dist || 1;
    boss.x += (dx / d) * boss.speed * dt;
    boss.y += (dy / d) * boss.speed * dt;

    if (d < boss.r + target.r + 6 && boss.atkCd <= 0) {
      boss.atkCd = 1.1;
      damagePlayer(target, boss.atk);
    }
  }

  function resolveWorldCollision(ent) {
    ent.x = Math.max(36, Math.min(W.WIDTH - 36, ent.x));
    ent.y = Math.max(36, Math.min(W.HEIGHT - 36, ent.y));
    for (const o of W.obstacles) {
      const dx = ent.x - o.x;
      const dy = ent.y - o.y;
      const minD = ent.r + o.r * 0.78;
      const d = Math.hypot(dx, dy);
      if (d < minD && d > 0.001) {
        const push = minD - d;
        ent.x += (dx / d) * push;
        ent.y += (dy / d) * push;
      }
    }
  }

  // ===== Main Game Loop =====
  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    simTime += dt;

    if (mode === 'solo' || mode === 'host') {
      updateSimulation(dt);
    } else if (mode === 'guest') {
      inputSyncTimer += dt;
      if (inputSyncTimer >= 0.033) {
        inputSyncTimer = 0;
        N.send({ type: 'input', input: { ...localInput } });
        localInput.special = false;
        localInput.dash = false;
      }
    }

    if (mode === 'host' && N.isConnected()) {
      netSyncTimer += dt;
      if (netSyncTimer >= 0.045) {
        netSyncTimer = 0;
        N.send({
          type: 'state',
          snapshot: {
            players: state.players,
            enemies: state.enemies,
            projectiles: state.projectiles,
            loot: state.loot,
            newEffects: pendingEffectsForGuest,
            wave: state.wave,
            phase: state.phase,
            waveTotal: state.waveTotal,
            waveRemaining: state.waveRemaining,
            bossTier: state.bossTier,
            failedWave: state.failedWave,
            questText: state.questText
          }
        });
        pendingEffectsForGuest = [];
      }
    } else if (pendingEffectsForGuest.length > 0) {
      pendingEffectsForGuest = [];
    }

    for (let i = state.effects.length - 1; i >= 0; i--) {
      const fx = state.effects[i];
      fx.age += dt;
      if (fx.vx) fx.x += fx.vx * dt;
      if (fx.vy) fx.y += fx.vy * dt;
      if (fx.kind === 'text') fx.y -= 28 * dt;
      if (fx.age >= fx.dur) state.effects.splice(i, 1);
    }

    const me = state.players[localId] || Object.values(state.players)[0];
    if (me) {
      const targetX = Math.max(0, Math.min(W.WIDTH - canvas.width, me.x - canvas.width / 2));
      const targetY = Math.max(0, Math.min(W.HEIGHT - canvas.height, me.y - canvas.height / 2));
      cam.x += (targetX - cam.x) * Math.min(1, dt * 8);
      cam.y += (targetY - cam.y) * Math.min(1, dt * 8);
    }

    render();

    if (onHudUpdate) onHudUpdate(state, localId);
    requestAnimationFrame(loop);
  }

  function render() {
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

    R.drawTerrain(ctx, cam, canvas.width, canvas.height, simTime);
    R.drawCampfire(ctx, simTime);

    for (const item of state.loot) R.drawLoot(ctx, item, simTime);

    const drawables = [];
    for (const o of W.obstacles) {
      if (o.x > cam.x - 80 && o.x < cam.x + canvas.width + 80 && o.y > cam.y - 80 && o.y < cam.y + canvas.height + 80) {
        drawables.push({ y: o.y, draw: () => R.drawObstacle(ctx, o) });
      }
    }
    drawables.push({ y: W.SHOP_NPC.y, draw: () => R.drawNpc(ctx, W.SHOP_NPC, simTime) });
    drawables.push({ y: W.ELDER_NPC.y, draw: () => R.drawNpc(ctx, W.ELDER_NPC, simTime) });

    for (const e of state.enemies) {
      drawables.push({ y: e.y, draw: () => R.drawEnemy(ctx, e, simTime) });
    }
    for (const p of Object.values(state.players)) {
      drawables.push({
        y: p.y,
        draw: () => R.drawChick(ctx, { ...p, time: simTime, isDashing: p.dashTime > 0 })
      });
    }

    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    for (const pr of state.projectiles) R.drawProjectile(ctx, pr);
    R.drawEffects(ctx, state.effects);

    ctx.restore();

    if (mmCtx) R.drawMinimap(mmCtx, state, localId);
  }

  function screenToWorldAim(clientX, clientY) {
    const me = state.players[localId];
    if (!me) return Math.PI / 2;
    const wx = clientX + cam.x;
    const wy = clientY + cam.y;
    return Math.atan2(wy - me.y, wx - me.x);
  }

  return {
    init,
    start,
    startNextWave,
    localInput,
    screenToWorldAim,
    handleNetMessage,
    removeGuestPlayer,
    triggerEmote,
    buyUpgrade,
    getUpgradeCost,
    getState: () => state,
    getLocalId: () => localId
  };
})();
