// Main UI Controller, Lobby Chick Preview, and Input Wiring for Pollo Quest
(() => {
  const W = window.WORLD;
  const R = window.RENDERER;
  const S = window.SFX;
  const N = window.NET;
  const G = window.GAME;

  // Profile state
  const profile = {
    name: 'Pollito',
    cls: 'knight',
    colorKey: 'classic',
    hat: 'none'
  };

  // DOM Elements
  const lobbyOverlay = document.getElementById('lobbyOverlay');
  const hud = document.getElementById('hud');
  const gameCanvas = document.getElementById('gameCanvas');
  const minimapCanvas = document.getElementById('minimapCanvas');
  const previewCanvas = document.getElementById('previewCanvas');
  const previewCtx = previewCanvas.getContext('2d');

  const playerNameInput = document.getElementById('playerNameInput');
  const roomCodeInput = document.getElementById('roomCodeInput');
  const createRoomBtn = document.getElementById('createRoomBtn');
  const joinRoomBtn = document.getElementById('joinRoomBtn');
  const soloBtn = document.getElementById('soloBtn');
  const netStatus = document.getElementById('netStatus');

  const roomPillText = document.getElementById('roomPillText');
  const copyInviteBtn = document.getElementById('copyInviteBtn');
  const muteBtn = document.getElementById('muteBtn');
  const shopToggleBtn = document.getElementById('shopToggleBtn');
  const shopModal = document.getElementById('shopModal');
  const closeShopBtn = document.getElementById('closeShopBtn');
  const toastContainer = document.getElementById('toastContainer');

  // ===== Live Animated Clay Chick Preview in Lobby =====
  let previewAngle = Math.PI / 2;
  let previewTime = 0;
  let draggingPreview = false;

  previewCanvas.addEventListener('pointerdown', () => {
    draggingPreview = true;
    previewAngle += Math.PI; // click flips front <-> back to see the cute tail!
    S.chirp();
  });
  window.addEventListener('pointerup', () => { draggingPreview = false; });
  previewCanvas.addEventListener('pointermove', (e) => {
    if (draggingPreview) previewAngle += e.movementX * 0.04;
  });

  function renderPreview(now) {
    if (!lobbyOverlay.classList.contains('hidden')) {
      previewTime = now / 1000;
      previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
      R.drawChick(previewCtx, {
        x: previewCanvas.width / 2,
        y: previewCanvas.height / 2 + 12,
        scale: 2.05,
        colorKey: profile.colorKey,
        hat: profile.hat,
        cls: profile.cls,
        aimAngle: previewAngle,
        walkPhase: previewTime * 3.5,
        isMoving: true,
        showHud: false,
        time: previewTime
      });
    }
    requestAnimationFrame(renderPreview);
  }
  requestAnimationFrame(renderPreview);

  // ===== Lobby Customizer Bindings =====
  playerNameInput.addEventListener('input', () => {
    profile.name = playerNameInput.value.trim() || 'Pollito';
  });

  document.getElementById('classSelector').addEventListener('click', (e) => {
    const btn = e.target.closest('.class-btn');
    if (!btn) return;
    document.querySelectorAll('.class-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    profile.cls = btn.dataset.class;
    S.chirp();
  });

  document.getElementById('colorSelector').addEventListener('click', (e) => {
    const btn = e.target.closest('.swatch');
    if (!btn) return;
    document.querySelectorAll('.swatch').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    profile.colorKey = btn.dataset.color;
  });

  document.getElementById('hatSelector').addEventListener('click', (e) => {
    const btn = e.target.closest('.hat-btn');
    if (!btn) return;
    document.querySelectorAll('.hat-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    profile.hat = btn.dataset.hat;
  });

  // Check ?room=XXXX in URL for direct invite links
  const params = new URLSearchParams(window.location.search);
  const urlRoom = params.get('room');
  if (urlRoom) {
    roomCodeInput.value = urlRoom.toUpperCase();
    showNetStatus(`🔗 Código de sala detectado: ${urlRoom}. ¡Pulsa "Unirse" para entrar con tu amigo!`);
  }

  function showNetStatus(msg, isError = false) {
    netStatus.textContent = msg;
    netStatus.classList.remove('hidden');
    netStatus.classList.toggle('error', isError);
  }

  function showToast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.3s';
      setTimeout(() => el.remove(), 320);
    }, 3200);
  }

  function enterGame(mode, roomCode = '') {
    profile.name = playerNameInput.value.trim() || 'Pollito';
    lobbyOverlay.classList.add('hidden');
    hud.classList.remove('hidden');

    // Update ability icons for selected class
    const clsDef = W.CLASSES[profile.cls];
    document.getElementById('attackIcon').textContent = clsDef.icon;
    document.getElementById('specialIcon').textContent = clsDef.specialIcon;
    document.getElementById('specialLabel').textContent = clsDef.specialName;

    if (mode === 'host') {
      roomPillText.textContent = `🌐 Sala: ${roomCode}`;
      copyInviteBtn.classList.remove('hidden');
      showToast(`🌐 Sala ${roomCode} creada. ¡Comparte el enlace con tu amigo!`);
    } else if (mode === 'guest') {
      roomPillText.textContent = `🟢 En Sala: ${roomCode}`;
      copyInviteBtn.classList.add('hidden');
      showToast(`🐣 ¡Conectado a la sala ${roomCode}!`);
    } else {
      roomPillText.textContent = '🎮 Modo Solo';
      copyInviteBtn.classList.add('hidden');
    }

    // Show touch controls on touch devices
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      document.getElementById('touchControls').classList.remove('hidden');
    }

    G.start(mode, profile);
    S.chirp();
  }

  // ===== Multiplayer Buttons =====
  createRoomBtn.addEventListener('click', () => {
    createRoomBtn.disabled = true;
    showNetStatus('⏳ Creando sala P2P (WebRTC)...');
    N.createRoom({
      ready: ({ roomCode }) => {
        createRoomBtn.disabled = false;
        enterGame('host', roomCode);
      },
      connected: () => {
        // Wait for guest's 'join' message with their profile
      },
      message: (msg) => G.handleNetMessage(msg),
      disconnected: () => G.removeGuestPlayer(),
      error: (err) => {
        createRoomBtn.disabled = false;
        showNetStatus(`❌ ${err}`, true);
      }
    });
  });

  joinRoomBtn.addEventListener('click', () => {
    const code = roomCodeInput.value.trim();
    if (!code) {
      showNetStatus('Escribe el código de 4 dígitos de tu amigo.', true);
      return;
    }
    joinRoomBtn.disabled = true;
    showNetStatus(`⏳ Conectando a la sala ${code}...`);
    N.joinRoom(code, {
      ready: ({ roomCode }) => {
        joinRoomBtn.disabled = false;
        enterGame('guest', roomCode);
        N.send({ type: 'join', profile: { ...profile } });
      },
      message: (msg) => G.handleNetMessage(msg),
      disconnected: () => {
        showToast('⚠️ Se perdió la conexión con el Host.');
      },
      error: (err) => {
        joinRoomBtn.disabled = false;
        showNetStatus(`❌ ${err}`, true);
      }
    });
  });

  soloBtn.addEventListener('click', () => {
    enterGame('solo');
  });

  copyInviteBtn.addEventListener('click', () => {
    const code = N.getRoomCode();
    const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
    navigator.clipboard.writeText(url).then(() => {
      showToast(`📋 ¡Enlace copiado! Código: ${code}`);
    }).catch(() => {
      prompt('Copia este enlace y pásaselo a tu amigo:', url);
    });
  });

  muteBtn.addEventListener('click', () => {
    const muted = S.toggleMute();
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  // ===== Intermission & Shop Modal =====
  const intermissionBar = document.getElementById('intermissionBar');
  const nextWaveBtn = document.getElementById('nextWaveBtn');
  const openShopBannerBtn = document.getElementById('openShopBannerBtn');

  nextWaveBtn.addEventListener('click', () => {
    toggleShop(false);
    G.startNextWave();
  });

  openShopBannerBtn.addEventListener('click', () => toggleShop(true));

  function toggleShop(force) {
    const st = G.getState();
    const wantOpen = force !== undefined ? force : shopModal.classList.contains('hidden');
    if (wantOpen && st.phase !== 'intermission') {
      showToast('🔒 La tienda se abre al terminar todos los enemigos de la oleada.');
      return;
    }
    shopModal.classList.toggle('hidden', !wantOpen);
    if (wantOpen) refreshShopUI();
  }

  shopToggleBtn.addEventListener('click', () => toggleShop());
  closeShopBtn.addEventListener('click', () => toggleShop(false));

  document.querySelectorAll('.shop-buy').forEach((btn) => {
    btn.addEventListener('click', () => {
      G.buyUpgrade(btn.dataset.upgrade);
      setTimeout(refreshShopUI, 60);
    });
  });

  function refreshShopUI() {
    const st = G.getState();
    const me = st.players[G.getLocalId()];
    if (!me) return;
    document.getElementById('shopGoldText').textContent = `🌽 ${me.gold}`;
    document.getElementById('upgAtkLvl').textContent = `Nv. ${me.upgAtk}`;
    document.getElementById('upgHpLvl').textContent = `Nv. ${me.upgHp}`;
    document.getElementById('upgSpdLvl').textContent = `Nv. ${me.upgSpd}`;
    document.getElementById('upgCdrLvl').textContent = `Nv. ${me.upgCdr || 0}`;

    const atkC = G.getUpgradeCost(me, 'atk');
    const hpC = G.getUpgradeCost(me, 'hp');
    const spdC = G.getUpgradeCost(me, 'spd');
    const cdrC = G.getUpgradeCost(me, 'cdr');
    const healC = G.getUpgradeCost(me, 'heal');

    document.getElementById('buyAtkBtn').textContent = `🌽 ${atkC}`;
    document.getElementById('buyHpBtn').textContent = `🌽 ${hpC}`;
    document.getElementById('buySpdBtn').textContent = `🌽 ${spdC}`;
    document.getElementById('buyCdrBtn').textContent = `🌽 ${cdrC}`;
    document.getElementById('buyHealBtn').textContent = `🌽 ${healC}`;

    document.getElementById('buyAtkBtn').disabled = me.gold < atkC;
    document.getElementById('buyHpBtn').disabled = me.gold < hpC;
    document.getElementById('buySpdBtn').disabled = me.gold < spdC;
    document.getElementById('buyCdrBtn').disabled = me.gold < cdrC;
    document.getElementById('buyHealBtn').disabled = me.gold < healC;
  }

  // ===== Emote Buttons =====
  document.querySelectorAll('.emote-btn').forEach((btn) => {
    btn.addEventListener('click', () => G.triggerEmote(btn.dataset.emote));
  });

  // ===== Keyboard & Mouse Controls =====
  const keys = {};

  function syncMoveKeys() {
    let dx = 0, dy = 0;
    if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
    G.localInput.dx = dx;
    G.localInput.dy = dy;
  }

  window.addEventListener('keydown', (e) => {
    if (!lobbyOverlay.classList.contains('hidden')) return;
    if (e.code === 'KeyE') {
      toggleShop();
      return;
    }
    if (e.code === 'Escape' && !shopModal.classList.contains('hidden')) {
      toggleShop(false);
      return;
    }
    if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
      G.triggerEmote(e.code.replace('Digit', ''));
      return;
    }

    keys[e.code] = true;
    syncMoveKeys();

    if (e.code === 'KeyJ') G.localInput.attack = true;
    if (e.code === 'Space' || e.code === 'KeyK' || e.code === 'KeyQ') {
      e.preventDefault();
      G.localInput.special = true;
    }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      G.localInput.dash = true;
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    syncMoveKeys();
    if (e.code === 'KeyJ') G.localInput.attack = false;
  });

  gameCanvas.addEventListener('mousemove', (e) => {
    G.localInput.aimAngle = G.screenToWorldAim(e.clientX, e.clientY);
  });

  gameCanvas.addEventListener('mousedown', (e) => {
    if (!lobbyOverlay.classList.contains('hidden')) return;
    G.localInput.aimAngle = G.screenToWorldAim(e.clientX, e.clientY);
    if (e.button === 0) G.localInput.attack = true;
    if (e.button === 2) G.localInput.special = true;
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) G.localInput.attack = false;
  });

  gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Clickable HUD ability slots
  document.getElementById('slotSpecial').addEventListener('click', () => { G.localInput.special = true; });
  document.getElementById('slotDash').addEventListener('click', () => { G.localInput.dash = true; });

  // ===== Touch Controls =====
  const joyZone = document.getElementById('joystickZone');
  const joyKnob = document.getElementById('joystickKnob');
  let joyId = null;

  joyZone.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    joyId = t.identifier;
    updateJoystick(t);
  }, { passive: true });

  joyZone.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) updateJoystick(t);
    }
  }, { passive: true });

  joyZone.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyId) {
        joyId = null;
        G.localInput.dx = 0;
        G.localInput.dy = 0;
        joyKnob.style.transform = 'translate(0, 0)';
      }
    }
  });

  function updateJoystick(touch) {
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = touch.clientX - cx;
    const dy = touch.clientY - cy;
    const maxR = 42;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxR, dist);
    const ang = Math.atan2(dy, dx);
    joyKnob.style.transform = `translate(${Math.cos(ang) * clamped}px, ${Math.sin(ang) * clamped}px)`;
    G.localInput.dx = (Math.cos(ang) * clamped) / maxR;
    G.localInput.dy = (Math.sin(ang) * clamped) / maxR;
    if (dist > 8) G.localInput.aimAngle = ang;
  }

  const touchAtk = document.getElementById('touchAttack');
  touchAtk.addEventListener('touchstart', (e) => { e.preventDefault(); G.localInput.attack = true; });
  touchAtk.addEventListener('touchend', () => { G.localInput.attack = false; });
  document.getElementById('touchSpecial').addEventListener('touchstart', (e) => { e.preventDefault(); G.localInput.special = true; });
  document.getElementById('touchDash').addEventListener('touchstart', (e) => { e.preventDefault(); G.localInput.dash = true; });

  // ===== HUD Sync =====
  function updateHud(st, localId) {
    const me = st.players[localId];
    if (!me) return;

    document.getElementById('hudP1Name').textContent = me.name;
    document.getElementById('hudP1Lvl').textContent = `Nv. ${me.lvl}`;
    document.getElementById('hudP1Hp').style.width = `${Math.max(0, (me.hp / me.maxHp) * 100)}%`;
    document.getElementById('hudP1HpText').textContent = `${Math.ceil(me.hp)}/${me.maxHp}`;
    document.getElementById('hudP1Xp').style.width = `${Math.min(100, (me.xp / me.xpNext) * 100)}%`;
    document.getElementById('hudGold').textContent = `🌽 ${me.gold}`;
    document.getElementById('hudZone').textContent = W.getZoneName(me.x, me.y);

    // Cooldown masks
    const clsDef = W.CLASSES[me.cls];
    document.getElementById('specialCd').style.height = `${Math.min(100, (me.specialCd / clsDef.specialCd) * 100)}%`;
    document.getElementById('dashCd').style.height = `${Math.min(100, (me.dashCd / clsDef.dashCd) * 100)}%`;

    // Partner card
    const partnerId = localId === 'p1' ? 'p2' : 'p1';
    const ally = st.players[partnerId];
    const p2Card = document.getElementById('p2Card');
    if (ally) {
      p2Card.classList.remove('hidden');
      document.getElementById('hudP2Name').textContent = ally.name;
      document.getElementById('hudP2Lvl').textContent = `Nv. ${ally.lvl}`;
      document.getElementById('hudP2Hp').style.width = `${Math.max(0, (ally.hp / ally.maxHp) * 100)}%`;
      document.getElementById('hudP2HpText').textContent = ally.downed ? '💫 ¡Aturdido!' : `${Math.ceil(ally.hp)}/${ally.maxHp}`;
      document.getElementById('hudP2State').textContent = ally.downed ? '🆘 Acércate a revivir' : '🟢 En equipo';
    } else {
      p2Card.classList.add('hidden');
    }

    // Wave Banner & Intermission Controls
    document.getElementById('waveText').textContent = st.questText;
    const isIntermission = st.phase === 'intermission';
    intermissionBar.classList.toggle('hidden', !isIntermission);
    shopToggleBtn.disabled = !isIntermission;
    shopToggleBtn.textContent = isIntermission ? '🛠️ Tienda' : '🔒 Tienda';

    if (isIntermission) {
      const nextNum = st.wave + 1;
      const isBossNext = nextNum % 5 === 0;
      if (st.failedWave) {
        nextWaveBtn.textContent = `🔄 Reintentar Oleada ${nextNum}`;
      } else if (isBossNext) {
        nextWaveBtn.textContent = `👑 Comenzar Oleada Jefe ${nextNum}`;
      } else {
        nextWaveBtn.textContent = `⚔️ Comenzar Oleada ${nextNum}`;
      }
    } else if (!shopModal.classList.contains('hidden')) {
      shopModal.classList.add('hidden');
    }

    const boss = st.enemies.find((e) => e.isBoss);
    const bossWrap = document.getElementById('bossBarWrap');
    if (boss) {
      bossWrap.classList.remove('hidden');
      document.getElementById('bossTitle').textContent = `👑 REY ZORRO DE PLASTILINA (Oleada ${st.wave})`;
      document.getElementById('bossHpFill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      document.getElementById('bossHpText').textContent = `${Math.ceil(boss.hp)}/${boss.maxHp}`;
    } else {
      bossWrap.classList.add('hidden');
    }

    if (!shopModal.classList.contains('hidden')) {
      refreshShopUI();
    }
  }

  // Initialize Game Engine
  G.init(gameCanvas, minimapCanvas, {
    onHudUpdate: updateHud,
    onToast: showToast
  });
})();
