// Handcrafted Clay / Plastilina Canvas 2D Renderer for Pollo Quest
window.RENDERER = (() => {
  const W = window.WORLD;

  function drawShadow(ctx, x, y, rx, ry, alpha = 0.25) {
    ctx.save();
    ctx.fillStyle = `rgba(38, 26, 12, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws the iconic hand-sculpted clay chick from the user's reference photos!
   * Supports facing angle (front, side, back with cute clay tail nub), waddle animation,
   * wing flapping, hats, weapons, and downed/revive state.
   */
  function drawChick(ctx, opts) {
    const {
      x, y,
      scale = 1,
      colorKey = 'classic',
      hat = 'none',
      cls = 'knight',
      aimAngle = Math.PI / 2,
      walkPhase = 0,
      isMoving = false,
      isDashing = false,
      attackAnim = 0, // 0..1
      hurtFlash = 0,
      downed = false,
      reviveProgress = 0,
      name = '',
      hp = 100,
      maxHp = 100,
      emote = null,
      showHud = true,
      time = 0
    } = opts;

    const pal = W.CHICK_PALETTES[colorKey] || W.CHICK_PALETTES.classic;
    const facingUp = Math.sin(aimAngle) < -0.45;
    const facingX = Math.cos(aimAngle); // -1..1
    const bob = isMoving ? Math.abs(Math.sin(walkPhase * 2)) * 4.5 : Math.sin(time * 3.2) * 1.4;
    const squashX = isDashing ? 1.15 : 1 + (isMoving ? Math.sin(walkPhase * 2) * 0.045 : 0);
    const squashY = isDashing ? 0.88 : 1 - (isMoving ? Math.sin(walkPhase * 2) * 0.045 : 0);
    const wingFlap = isDashing
      ? Math.sin(time * 38) * 0.55
      : isMoving
        ? Math.sin(walkPhase * 2) * 0.28
        : Math.sin(time * 3.2) * 0.08;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Ground shadow
    drawShadow(ctx, 0, 17, 22, 9, downed ? 0.18 : 0.28);

    // Revive progress ring if downed
    if (downed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 6, 34, 0, Math.PI * 2);
      ctx.stroke();

      if (reviveProgress > 0) {
        ctx.strokeStyle = '#6EF087';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 6, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, reviveProgress));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Apply bob & squash
    ctx.save();
    ctx.translate(0, -bob + (downed ? 5 : 0));
    if (downed) ctx.rotate(0.28);
    ctx.scale(squashX, squashY);

    // ---- 1. Tiny stubby orange clay feet (waddling!) ----
    const leftFootY = 14 + (isMoving ? Math.max(0, Math.sin(walkPhase * 2)) * -3.5 : 0);
    const rightFootY = 14 + (isMoving ? Math.max(0, -Math.sin(walkPhase * 2)) * -3.5 : 0);

    function drawFoot(fx, fy) {
      ctx.fillStyle = '#EE561D';
      ctx.strokeStyle = '#8C2A07';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 5.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // tiny highlight
      ctx.fillStyle = 'rgba(255, 195, 145, 0.55)';
      ctx.beginPath();
      ctx.ellipse(fx - 1.5, fy - 1, 2.1, 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawFoot(-7.5, leftFootY);
    drawFoot(7.5, rightFootY);

    // ---- 2. Stubby rounded clay side wings ----
    function drawWing(side) {
      ctx.save();
      ctx.translate(side * 20.5, 1);
      ctx.rotate(side * (0.14 + wingFlap));
      const wg = ctx.createRadialGradient(-side * 2, -3, 1, 0, 0, 12);
      wg.addColorStop(0, pal.light);
      wg.addColorStop(0.55, pal.wing);
      wg.addColorStop(1, pal.shade);
      ctx.fillStyle = wg;
      ctx.strokeStyle = pal.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 9.8, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Subtle clay wing crease lines (like in the reference photo)
      ctx.strokeStyle = pal.shade;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(side * 1.5, -3.5);
      ctx.lineTo(side * 3.8, -1.5);
      ctx.moveTo(side * 1.8, 1.2);
      ctx.lineTo(side * 4.0, 3.2);
      ctx.stroke();
      ctx.restore();
    }
    drawWing(-1);
    drawWing(1);

    // ---- 3. Plump round clay body ----
    const bodyGrad = ctx.createRadialGradient(-7, -8, 3, 0, 2, 24);
    bodyGrad.addColorStop(0, hurtFlash > 0 ? '#FFFFFF' : pal.light);
    bodyGrad.addColorStop(0.35, hurtFlash > 0 ? '#FFD4D4' : pal.body);
    bodyGrad.addColorStop(1, hurtFlash > 0 ? '#F28B82' : pal.shade);

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = pal.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 21.5, 17.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft matte clay highlight on top of head
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.ellipse(-6, -9.5, 7.5, 3.6, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // ---- 4. Face (front/side) OR Cute Tail Nub (back view from photo #2!) ----
    if (facingUp) {
      // Back view: cute stubby yellow clay tail tuft sticking out in the middle!
      ctx.save();
      const tailWag = isMoving ? Math.sin(walkPhase * 4) * 0.18 : 0;
      ctx.translate(0, 3);
      ctx.rotate(tailWag);
      ctx.fillStyle = pal.wing;
      ctx.strokeStyle = pal.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.light;
      ctx.beginPath();
      ctx.ellipse(-1.5, -1.2, 2.2, 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // Front / 3/4 view matching reference photo #1!
      const shiftX = Math.max(-5.5, Math.min(5.5, facingX * 5.2));
      const shiftY = Math.max(-2, Math.min(3, Math.sin(aimAngle) * 2.4));

      // Big cute dark clay eyes (slightly vertical ovals, spaced apart)
      function drawEye(ex, ey) {
        if (downed) {
          // X eyes when downed
          ctx.strokeStyle = '#231E18';
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - 3.5, ey - 3.5);
          ctx.lineTo(ex + 3.5, ey + 3.5);
          ctx.moveTo(ex + 3.5, ey - 3.5);
          ctx.lineTo(ex - 3.5, ey + 3.5);
          ctx.stroke();
          return;
        }
        ctx.fillStyle = '#231E18';
        ctx.beginPath();
        ctx.ellipse(ex, ey, 4.3, 5.2, 0, 0, Math.PI * 2);
        ctx.fill();
        // Tiny matte clay eye shine
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.arc(ex - 1.4, ey - 1.8, 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
      drawEye(-8.2 + shiftX, -2.5 + shiftY);
      drawEye(8.2 + shiftX, -2.5 + shiftY);

      // Cute orange rounded-triangle clay beak centered between/below eyes!
      ctx.save();
      ctx.translate(shiftX * 1.12, 4.6 + shiftY);
      ctx.fillStyle = '#EE561D';
      ctx.strokeStyle = '#8C2A07';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(0, 5.5);
      ctx.quadraticCurveTo(-5.8, 1.2, -4.6, -2.8);
      ctx.quadraticCurveTo(0, -4.8, 4.6, -2.8);
      ctx.quadraticCurveTo(5.8, 1.2, 0, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Beak clay highlight
      ctx.fillStyle = 'rgba(255, 200, 150, 0.5)';
      ctx.beginPath();
      ctx.ellipse(-1.4, -1.2, 1.8, 1.0, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // ---- 5. Hats / Accessories ----
    drawHat(ctx, hat);

    // ---- 6. Class Weapon ----
    if (!downed) {
      drawWeapon(ctx, cls, aimAngle, attackAnim);
    }

    ctx.restore(); // end body bob/squash

    // Dizzy stars when downed
    if (downed) {
      for (let i = 0; i < 3; i++) {
        const a = time * 3.5 + (i * Math.PI * 2) / 3;
        const sx = Math.cos(a) * 18;
        const sy = -22 + Math.sin(a) * 5;
        ctx.fillStyle = '#FFE44D';
        ctx.strokeStyle = '#5C4507';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // ---- 7. Nameplate, mini HP bar & Emote bubble ----
    if (showHud) {
      if (name) {
        ctx.font = '800 12px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(38, 26, 12, 0.85)';
        ctx.strokeText(name, 0, -30);
        ctx.fillStyle = '#FFF9EB';
        ctx.fillText(name, 0, -30);
      }

      if (hp < maxHp || downed) {
        const bw = 38;
        const pct = Math.max(0, Math.min(1, hp / maxHp));
        ctx.fillStyle = '#332619';
        ctx.fillRect(-bw / 2 - 1, -26, bw + 2, 6);
        ctx.fillStyle = downed ? '#FFB74D' : pct > 0.35 ? '#58D672' : '#FF5A52';
        ctx.fillRect(-bw / 2, -25, bw * pct, 4);
      }

      if (emote && emote.text) {
        ctx.save();
        ctx.translate(0, -48);
        ctx.font = '800 13px Nunito, sans-serif';
        const tw = ctx.measureText(emote.text).width + 16;
        ctx.fillStyle = '#FFFDF5';
        ctx.strokeStyle = '#302418';
        ctx.lineWidth = 2.5;
        roundRect(ctx, -tw / 2, -14, tw, 24, 10);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#302418';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emote.text, 0, -2);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawHat(ctx, hat) {
    if (!hat || hat === 'none') return;
    ctx.save();
    ctx.translate(0, -16);
    if (hat === 'crown') {
      ctx.fillStyle = '#FFD700';
      ctx.strokeStyle = '#7A5400';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 2);
      ctx.lineTo(-12, -9);
      ctx.lineTo(-4, -4);
      ctx.lineTo(0, -12);
      ctx.lineTo(4, -4);
      ctx.lineTo(12, -9);
      ctx.lineTo(10, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E53935';
      ctx.beginPath();
      ctx.arc(0, -3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (hat === 'leaf') {
      ctx.strokeStyle = '#2E6B24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(2, -7, 0, -11);
      ctx.stroke();
      ctx.fillStyle = '#6BD957';
      ctx.beginPath();
      ctx.ellipse(6, -9, 7, 3.8, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (hat === 'bandana') {
      ctx.fillStyle = '#E54D42';
      ctx.strokeStyle = '#6E1812';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 3, 17, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Little ribbon knot
      ctx.beginPath();
      ctx.moveTo(14, 2);
      ctx.lineTo(23, -3);
      ctx.lineTo(21, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hat === 'wizard') {
      ctx.fillStyle = '#4B57C9';
      ctx.strokeStyle = '#1E2463';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 2, 16, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, 1);
      ctx.lineTo(2, -19);
      ctx.lineTo(10, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFE44D';
      ctx.beginPath();
      ctx.arc(0, -6, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWeapon(ctx, cls, aimAngle, attackAnim) {
    ctx.save();
    const swingOffset = attackAnim > 0 ? Math.sin(attackAnim * Math.PI) * 1.35 - 0.45 : 0;
    ctx.rotate(aimAngle + (cls === 'knight' ? swingOffset : 0));

    if (cls === 'knight') {
      ctx.translate(22, 2);
      // Wooden/gold clay sword
      ctx.fillStyle = '#D9E2EC';
      ctx.strokeStyle = '#334E68';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(20, -2.5);
      ctx.lineTo(25, 0);
      ctx.lineTo(20, 2.5);
      ctx.lineTo(0, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Guard
      ctx.fillStyle = '#F5B82E';
      ctx.strokeStyle = '#6E4C08';
      ctx.fillRect(-3, -7, 4.5, 14);
      ctx.strokeRect(-3, -7, 4.5, 14);
    } else if (cls === 'mage') {
      const kick = attackAnim > 0 ? Math.sin(attackAnim * Math.PI) * 5 : 0;
      ctx.translate(20 + kick, 4);
      ctx.strokeStyle = '#6E4521';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
      // Glowing orb tip
      ctx.fillStyle = '#7CE8FF';
      ctx.strokeStyle = '#1B6B8A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(20, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (cls === 'archer') {
      ctx.translate(20, 0);
      ctx.strokeStyle = '#7D4E24';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(-4, 0, 12, -1.05, 1.05);
      ctx.stroke();
      ctx.strokeStyle = '#F7EFE0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(2, -10.5);
      ctx.lineTo(attackAnim > 0 ? -4 : 1, 0);
      ctx.lineTo(2, 10.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ===== World Terrain & Props =====
  function drawTerrain(ctx, cam, viewW, viewH, time) {
    // Base meadow green
    ctx.fillStyle = '#89C95E';
    ctx.fillRect(cam.x, cam.y, viewW, viewH);

    // East forest darker grass tint
    ctx.fillStyle = '#6AB04C';
    ctx.fillRect(1420, 0, W.WIDTH - 1420, W.HEIGHT);

    // North rocky highlands tint
    ctx.fillStyle = '#8FA676';
    ctx.fillRect(0, 0, W.WIDTH, 660);

    // Dirt roads
    ctx.fillStyle = '#D9B882';
    ctx.strokeStyle = '#B8955E';
    ctx.lineWidth = 6;
    // West-East road
    roundRect(ctx, 260, 1222, 1880, 76, 38);
    ctx.fill();
    ctx.stroke();
    // North-South road
    roundRect(ctx, 1162, 360, 76, 940, 38);
    ctx.fill();
    ctx.stroke();

    // Village safe circle
    ctx.save();
    ctx.fillStyle = '#E5CC9A';
    ctx.strokeStyle = '#C2A36B';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(W.VILLAGE.x, W.VILLAGE.y, W.VILLAGE.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cozy inner grass ring
    ctx.strokeStyle = 'rgba(137, 201, 94, 0.45)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(W.VILLAGE.x, W.VILLAGE.y, W.VILLAGE.r - 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Boss stone arena
    ctx.save();
    ctx.fillStyle = '#A8A296';
    ctx.strokeStyle = '#6E685F';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(W.BOSS_ARENA.x, W.BOSS_ARENA.y, W.BOSS_ARENA.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 83, 30, 0.22)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(W.BOSS_ARENA.x, W.BOSS_ARENA.y, W.BOSS_ARENA.r - 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // World border fence
    ctx.strokeStyle = '#5C4523';
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, W.WIDTH - 16, W.HEIGHT - 16);

    // Non-colliding props (flowers, grass, pebbles)
    for (const p of W.props) {
      if (p.x < cam.x - 30 || p.x > cam.x + viewW + 30 || p.y < cam.y - 30 || p.y > cam.y + viewH + 30) continue;
      if (p.type === 'grass') {
        ctx.strokeStyle = '#5E9E3B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 3, p.y - p.size);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 3, p.y - p.size * 0.9);
        ctx.stroke();
      } else if (p.type === 'flower') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F5B82E';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.25, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(110, 100, 88, 0.45)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 0.65, p.size * 0.4, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Campfire healing aura
    const pulse = 1 + Math.sin(time * 3.5) * 0.05;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 190, 85, 0.14)';
    ctx.beginPath();
    ctx.arc(W.CAMPFIRE.x, W.CAMPFIRE.y, 120 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCampfire(ctx, time) {
    const { x, y } = W.CAMPFIRE;
    drawShadow(ctx, x, y + 10, 26, 12, 0.28);
    // Stone ring
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.fillStyle = '#9C968C';
      ctx.strokeStyle = '#4F4A44';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 19, y + Math.sin(a) * 13 + 4, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // Animated clay flames
    const f1 = Math.sin(time * 10) * 3;
    ctx.fillStyle = '#EE561D';
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 13, 15 + f1 * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFD54F';
    ctx.beginPath();
    ctx.ellipse(x + f1 * 0.3, y - 2, 7.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '800 11px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFF9EB';
    ctx.strokeStyle = '#302418';
    ctx.lineWidth = 3;
    ctx.strokeText('🔥 Hoguera (Cura)', x, y + 32);
    ctx.fillText('🔥 Hoguera (Cura)', x, y + 32);
  }

  function drawNpc(ctx, npc, time) {
    const isShop = npc === W.SHOP_NPC;
    drawChick(ctx, {
      x: npc.x,
      y: npc.y,
      scale: 1.15,
      colorKey: isShop ? 'peach' : 'cream',
      hat: isShop ? 'bandana' : 'crown',
      cls: isShop ? 'knight' : 'mage',
      aimAngle: Math.PI / 2,
      time,
      showHud: false
    });
    ctx.save();
    ctx.font = '800 12px Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#302418';
    ctx.lineWidth = 3.5;
    const label = isShop ? '🛠️ Gallo Herrero [E]' : '📜 Abuelo Pollo';
    ctx.strokeText(label, npc.x, npc.y - 34);
    ctx.fillStyle = isShop ? '#FFE44D' : '#FFF9EB';
    ctx.fillText(label, npc.x, npc.y - 34);
    ctx.restore();
  }

  function drawObstacle(ctx, o) {
    drawShadow(ctx, o.x, o.y + o.r * 0.45, o.r * 1.05, o.r * 0.5, 0.25);
    if (o.kind === 'tree') {
      // Clay trunk
      ctx.fillStyle = '#8C5A32';
      ctx.strokeStyle = '#4A2D15';
      ctx.lineWidth = 2.5;
      roundRect(ctx, o.x - 9, o.y - 8, 18, 24, 5);
      ctx.fill();
      ctx.stroke();
      // Plump clay canopy
      const g = ctx.createRadialGradient(o.x - 8, o.y - 26, 4, o.x, o.y - 16, o.r * 1.35);
      g.addColorStop(0, '#7CE068');
      g.addColorStop(0.65, '#48A842');
      g.addColorStop(1, '#2D752A');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#20521E';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(o.x, o.y - 16, o.r * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (o.kind === 'pine') {
      ctx.fillStyle = '#734A28';
      ctx.strokeStyle = '#3D2411';
      ctx.lineWidth = 2.2;
      ctx.fillRect(o.x - 7, o.y - 2, 14, 18);
      ctx.strokeRect(o.x - 7, o.y - 2, 14, 18);
      ctx.fillStyle = '#2E7D4F';
      ctx.strokeStyle = '#17472B';
      ctx.lineWidth = 2.5;
      for (let layer = 0; layer < 2; layer++) {
        const ly = o.y - 6 - layer * 16;
        const w = o.r * (1.2 - layer * 0.25);
        ctx.beginPath();
        ctx.moveTo(o.x, ly - 26);
        ctx.lineTo(o.x - w, ly + 4);
        ctx.lineTo(o.x + w, ly + 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (o.kind === 'rock') {
      const g = ctx.createRadialGradient(o.x - 6, o.y - 6, 3, o.x, o.y, o.r);
      g.addColorStop(0, '#CFC9BE');
      g.addColorStop(0.6, '#9B9488');
      g.addColorStop(1, '#6E685E');
      ctx.fillStyle = g;
      ctx.strokeStyle = '#47433D';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(o.x, o.y, o.r, o.r * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (o.kind === 'post') {
      ctx.fillStyle = '#A87444';
      ctx.strokeStyle = '#4F3218';
      ctx.lineWidth = 2.2;
      roundRect(ctx, o.x - 7, o.y - 16, 14, 24, 4);
      ctx.fill();
      ctx.stroke();
    } else if (o.kind === 'pillar') {
      ctx.fillStyle = '#B8B2A6';
      ctx.strokeStyle = '#524D45';
      ctx.lineWidth = 2.5;
      roundRect(ctx, o.x - 16, o.y - 28, 32, 42, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D4CEC2';
      ctx.fillRect(o.x - 18, o.y - 32, 36, 9);
      ctx.strokeRect(o.x - 18, o.y - 32, 36, 9);
    }
  }

  // ===== Clay Enemies & Boss =====
  function drawEnemy(ctx, e, time) {
    const def = W.ENEMY_TYPES[e.type];
    if (!def) return;
    const bounce = Math.abs(Math.sin(time * (e.isBoss ? 4.5 : 6.5) + e.id)) * (e.isBoss ? 5 : 4);
    const flash = e.hurtFlash > 0;

    // Boss attack telegraph ring
    if (e.isBoss && e.telegraph > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(235, 64, 52, 0.22)';
      ctx.strokeStyle = '#FF4D42';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.telegraphRadius || 140, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawShadow(ctx, e.x, e.y + def.r * 0.72, def.r * 1.05, def.r * 0.45, 0.28);

    ctx.save();
    ctx.translate(e.x, e.y - bounce);

    const g = ctx.createRadialGradient(-def.r * 0.3, -def.r * 0.35, 3, 0, 0, def.r * 1.2);
    g.addColorStop(0, flash ? '#FFFFFF' : def.color);
    g.addColorStop(1, flash ? '#FFCDD2' : def.shade);
    ctx.fillStyle = g;
    ctx.strokeStyle = '#332214';
    ctx.lineWidth = e.isBoss ? 3.5 : 2.4;

    if (e.type === 'slime') {
      ctx.beginPath();
      ctx.ellipse(0, 2, def.r * 1.08, def.r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Angry cute eyes
      ctx.fillStyle = '#231E18';
      ctx.beginPath();
      ctx.arc(-6, -1, 3.2, 0, Math.PI * 2);
      ctx.arc(6, -1, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'worm') {
      // Segmented clay worm
      ctx.beginPath();
      ctx.arc(-9, 3, 12, 0, Math.PI * 2);
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.arc(10, -2, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#231E18';
      ctx.beginPath();
      ctx.arc(7, -5, 2.8, 0, Math.PI * 2);
      ctx.arc(14, -5, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'spiky') {
      // Spiky purple clay hedgehog
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rad = i % 2 === 0 ? def.r * 1.2 : def.r * 0.85;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF';
      ctx.beginPath();
      ctx.arc(-6, -2, 3.5, 0, Math.PI * 2);
      ctx.arc(6, -2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#231E18';
      ctx.beginPath();
      ctx.arc(-6, -2, 1.8, 0, Math.PI * 2);
      ctx.arc(6, -2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'fox' || e.type === 'boss') {
      const r = def.r;
      // Pointy clay fox ears
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.35);
      ctx.lineTo(-r * 0.55, -r * 1.18);
      ctx.lineTo(-r * 0.1, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(r * 0.72, -r * 0.35);
      ctx.lineTo(r * 0.55, -r * 1.18);
      ctx.lineTo(r * 0.1, -r * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Round fox body
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Cream cheeks
      ctx.fillStyle = '#FFF3D6';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.25, r * 0.62, r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes & fierce brows
      ctx.fillStyle = '#231E18';
      ctx.beginPath();
      ctx.arc(-r * 0.3, -r * 0.12, r * 0.13, 0, Math.PI * 2);
      ctx.arc(r * 0.3, -r * 0.12, r * 0.13, 0, Math.PI * 2);
      ctx.fill();
      // Nose
      ctx.beginPath();
      ctx.arc(0, r * 0.16, r * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Boss Golden Crown!
      if (e.isBoss) {
        ctx.save();
        ctx.translate(0, -r * 0.9);
        ctx.scale(1.6, 1.6);
        drawHat(ctx, 'crown');
        ctx.restore();
      }
    }

    ctx.restore();

    // Mini HP bar above regular enemies
    if (!e.isBoss && e.hp < e.maxHp) {
      const bw = 36;
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#2B1F14';
      ctx.fillRect(e.x - bw / 2 - 1, e.y - def.r - 14, bw + 2, 6);
      ctx.fillStyle = '#FF5A52';
      ctx.fillRect(e.x - bw / 2, e.y - def.r - 13, bw * pct, 4);
    }
  }

  function drawLoot(ctx, item, time) {
    const bob = Math.sin(time * 5 + item.id) * 3;
    drawShadow(ctx, item.x, item.y + 8, 9, 4, 0.22);
    ctx.save();
    ctx.translate(item.x, item.y + bob);
    if (item.kind === 'gold') {
      // Golden Corn Kernel
      ctx.fillStyle = '#FFD700';
      ctx.strokeStyle = '#8C5E00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 9, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (item.kind === 'heart') {
      ctx.fillStyle = '#FF5252';
      ctx.strokeStyle = '#7A1616';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-4, -2, 5, 0, Math.PI * 2);
      ctx.arc(4, -2, 5, 0, Math.PI * 2);
      ctx.moveTo(-8.5, 0);
      ctx.lineTo(0, 9);
      ctx.lineTo(8.5, 0);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    if (p.kind === 'magic') {
      ctx.fillStyle = '#7CE8FF';
      ctx.strokeStyle = '#1E7396';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (p.kind === 'seed') {
      ctx.fillStyle = '#FFE082';
      ctx.strokeStyle = '#6E4C0A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Enemy orb
      ctx.fillStyle = '#FF6E40';
      ctx.strokeStyle = '#7F2306';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEffects(ctx, effects) {
    for (const fx of effects) {
      const t = fx.age / fx.dur;
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (fx.kind === 'slash') {
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.angle);
        ctx.strokeStyle = '#FFF3A8';
        ctx.lineWidth = 10 * (1 - t * 0.5);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, fx.r, -1.0, 1.0);
        ctx.stroke();
      } else if (fx.kind === 'ring') {
        ctx.strokeStyle = fx.color || '#7CE8FF';
        ctx.lineWidth = 6 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.r * (0.3 + t * 0.7), 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.kind === 'particle') {
        ctx.fillStyle = fx.color || '#FFF0A8';
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.r * (1 - t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'text') {
        ctx.font = `800 ${fx.size || 15}px Fredoka, sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#2B1F14';
        ctx.lineWidth = 3.5;
        ctx.strokeText(fx.text, fx.x, fx.y);
        ctx.fillStyle = fx.color || '#FFF';
        ctx.fillText(fx.text, fx.x, fx.y);
      }
      ctx.restore();
    }
  }

  function drawMinimap(mmCtx, state, localId) {
    const mw = mmCtx.canvas.width;
    const mh = mmCtx.canvas.height;
    const sx = mw / W.WIDTH;
    const sy = mh / W.HEIGHT;

    mmCtx.clearRect(0, 0, mw, mh);
    mmCtx.fillStyle = '#4B7D38';
    mmCtx.fillRect(0, 0, mw, mh);

    // Forest
    mmCtx.fillStyle = '#3B662C';
    mmCtx.fillRect(1420 * sx, 0, (W.WIDTH - 1420) * sx, mh);
    // North ruins
    mmCtx.fillStyle = '#6B755E';
    mmCtx.fillRect(0, 0, mw, 660 * sy);

    // Village
    mmCtx.fillStyle = '#DFC38C';
    mmCtx.beginPath();
    mmCtx.arc(W.VILLAGE.x * sx, W.VILLAGE.y * sy, W.VILLAGE.r * sx, 0, Math.PI * 2);
    mmCtx.fill();

    // Boss arena
    mmCtx.fillStyle = '#999286';
    mmCtx.beginPath();
    mmCtx.arc(W.BOSS_ARENA.x * sx, W.BOSS_ARENA.y * sy, W.BOSS_ARENA.r * sx, 0, Math.PI * 2);
    mmCtx.fill();

    // Enemies
    for (const e of state.enemies) {
      mmCtx.fillStyle = e.isBoss ? '#FF3D00' : '#FF8A80';
      mmCtx.beginPath();
      mmCtx.arc(e.x * sx, e.y * sy, e.isBoss ? 4.8 : 2.1, 0, Math.PI * 2);
      mmCtx.fill();
    }

    // Players
    for (const p of Object.values(state.players)) {
      mmCtx.fillStyle = p.id === localId ? '#FFE44D' : '#64D2FF';
      mmCtx.strokeStyle = '#231E18';
      mmCtx.lineWidth = 1.5;
      mmCtx.beginPath();
      mmCtx.arc(p.x * sx, p.y * sy, 4.2, 0, Math.PI * 2);
      mmCtx.fill();
      mmCtx.stroke();
    }
  }

  return {
    drawChick,
    drawTerrain,
    drawCampfire,
    drawNpc,
    drawObstacle,
    drawEnemy,
    drawLoot,
    drawProjectile,
    drawEffects,
    drawMinimap
  };
})();
