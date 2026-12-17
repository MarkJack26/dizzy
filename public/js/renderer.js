import {
  C64_PALETTE,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FRAME_BOTTOM,
  GRID_COLS,
  GRID_ROWS,
  INVENTORY_SLOTS,
  ITEMS,
  MAX_HEALTH,
  NES_PALETTE,
  PLAYER_H,
  PLAYER_W,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
  PLAYFIELD_X,
  PLAYFIELD_Y,
  TILE,
  TILE_SIZE,
  TOTAL_STARS,
} from './constants.js';
import { ROOMS } from './world.js';

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function renderGame(ctx, state, particles, timeSec, renderScale = 3) {
  ctx.save();
  ctx.scale(renderScale, renderScale);
  ctx.imageSmoothingEnabled = !state.retroStyle;

  // Outer C64 black border
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Inner playfield clipped to rounded forest viewport
  ctx.save();
  ctx.translate(PLAYFIELD_X, PLAYFIELD_Y);
  roundRect(ctx, 0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT, 14);
  ctx.clip();

  if (state.status === 'title') {
    renderTitleScreen(ctx, state, timeSec);
  } else if (state.status === 'respawn') {
    renderHocusPocus(ctx, state, timeSec);
  } else {
    const roomDef = ROOMS[state.currentRoomId];
    const roomState = state.rooms[state.currentRoomId];

    renderBackdrop(ctx, roomDef, state.retroStyle, timeSec);
    renderDecorations(ctx, roomDef, state, timeSec);
    renderTiles(ctx, roomDef, roomState, state.retroStyle, timeSec);
    renderZiplines(ctx, roomDef);
    renderDoorsAndInteractables(ctx, roomDef, state, timeSec);
    renderStars(ctx, roomDef, state, timeSec);
    renderWorldItems(ctx, state, timeSec);
    renderBarriers(ctx, roomDef, state, timeSec);
    renderNPCs(ctx, roomDef, state, timeSec);
    renderEnemiesAndBoss(ctx, roomState, state, timeSec);
    renderPlayer(ctx, state, timeSec);
    renderParticles(ctx, particles);

    if (roomDef.darkness) {
      renderMineDarkness(ctx, state);
    }

    renderDialogue(ctx, state);

    if (state.status === 'paused') {
      renderOverlay(ctx, 'PAUSED', 'Press P or Resume to continue', C64_PALETTE.CYAN);
    } else if (state.status === 'gameover') {
      renderOverlay(ctx, 'GAME OVER', `Final Score: ${state.score} • Press SPACE or FIRE`, '#fb7185');
    } else if (state.status === 'victory') {
      renderVictoryOverlay(ctx, state, timeSec);
    }
  }

  ctx.restore();

  // Gnarled forest tree-trunk border and top HUD banner
  renderTreeFrameAndHud(ctx, state, timeSec);

  ctx.restore();
}

function renderTreeFrameAndHud(ctx, state, t) {
  const px = PLAYFIELD_X;
  const py = PLAYFIELD_Y;
  const pw = PLAYFIELD_WIDTH;
  const ph = PLAYFIELD_HEIGHT;

  // Mask outside the rounded playfield so tree artwork hugs the viewport cleanly
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  roundRectPath(ctx, px, py, pw, ph, 14);
  ctx.clip('evenodd');

  // Outer C64 black margin (matches pexy.io emulator framing)
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Main gnarled bark silhouette framing the playfield (inset ~16px from outer black edge)
  const fx = 18;
  const fy = 16;
  const fw = CANVAS_WIDTH - fx * 2;
  const fh = CANVAS_HEIGHT - fy * 2;

  // Dark bark base
  ctx.fillStyle = C64_PALETTE.BROWN_DARK;
  roundRect(ctx, fx, fy, fw, fh, 18);
  ctx.fill();

  // Left & Right gnarled tree trunks
  drawGnarledTrunkColumn(ctx, fx, py - 18, px - fx + 6, ph + 32, false);
  drawGnarledTrunkColumn(ctx, px + pw - 6, py - 18, CANVAS_WIDTH - fx - (px + pw - 6), ph + 32, true);

  // Bottom root crossbeam
  ctx.fillStyle = C64_PALETTE.BROWN;
  ctx.fillRect(px - 8, py + ph - 2, pw + 16, 20);
  ctx.fillStyle = C64_PALETTE.BARK;
  for (let x = px - 4; x < px + pw + 4; x += 20) {
    ctx.fillRect(x, py + ph + 2, 12, 5);
    ctx.fillStyle = C64_PALETTE.BARK_LIGHT;
    ctx.fillRect(x + 2, py + ph + 3, 6, 2);
    ctx.fillStyle = C64_PALETTE.BARK;
  }

  // Top canopy arch & HUD backdrop
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(fx + 22, fy + 2, fw - 44, py - fy - 10);

  // Upper tree-trunk branch borders framing the top HUD
  drawTopCanopyBranches(ctx, fx, fy, fw, py);

  // Crisp inner wooden bezel around rounded playfield
  ctx.strokeStyle = C64_PALETTE.BARK_LIGHT;
  ctx.lineWidth = 3;
  roundRect(ctx, px - 1.5, py - 1.5, pw + 3, ph + 3, 15);
  ctx.stroke();

  ctx.restore();

  // Top HUD Content (rendered crisply over the top canopy)
  renderTopHudContent(ctx, state, t);
}

function drawGnarledTrunkColumn(ctx, x, y, w, h, mirror) {
  ctx.save();
  ctx.fillStyle = C64_PALETTE.BROWN;
  ctx.fillRect(x + 4, y, w - 8, h);

  // Twisted bark ribs
  for (let yy = y; yy < y + h; yy += 8) {
    const wave = Math.round(Math.sin(yy * 0.08 + (mirror ? 2 : 0)) * 3);
    ctx.fillStyle = C64_PALETTE.BARK;
    ctx.fillRect(x + 6 + wave, yy, Math.max(8, w - 16), 6);
    ctx.fillStyle = C64_PALETTE.BARK_LIGHT;
    ctx.fillRect(x + 10 + wave, yy + 1, 5, 4);
    ctx.fillStyle = C64_PALETTE.BROWN_DARK;
    ctx.fillRect(x + (mirror ? 4 : w - 10), yy + 2, 4, 5);
  }

  // Flared roots at bottom & top
  ctx.fillStyle = C64_PALETTE.BARK;
  ctx.fillRect(x - 2, y + h - 24, w + 8, 16);
  ctx.fillRect(x + 2, y - 6, w - 2, 18);
  ctx.restore();
}

function drawTopCanopyBranches(ctx, fx, fy, fw, py) {
  // Left & Right upper branch sweeps
  ctx.fillStyle = C64_PALETTE.BARK;
  ctx.fillRect(fx + 4, fy + 20, 48, py - fy - 12);
  ctx.fillRect(fx + fw - 52, fy + 20, 48, py - fy - 12);

  // Leafy pixel clusters at top corners & along branch arch
  const clusters = [
    [fx + 14, fy + 16], [fx + 32, fy + 10], [fx + 52, fy + 14], [fx + 110, fy + 8],
    [fx + fw - 14, fy + 16], [fx + fw - 32, fy + 10], [fx + fw - 52, fy + 14], [fx + fw - 110, fy + 8],
    [fx + 18, py - 8], [fx + fw - 18, py - 8],
  ];
  for (const [cx, cy] of clusters) {
    ctx.fillStyle = C64_PALETTE.BROWN;
    ctx.fillRect(cx - 10, cy - 4, 20, 10);
    ctx.fillStyle = C64_PALETTE.BARK_LIGHT;
    ctx.fillRect(cx - 6, cy - 2, 12, 4);
  }

  // Horizontal canopy branch shelf directly above playfield
  ctx.fillStyle = C64_PALETTE.BARK;
  ctx.fillRect(PLAYFIELD_X - 8, py - 9, PLAYFIELD_WIDTH + 16, 8);
  ctx.fillStyle = C64_PALETTE.BROWN_DARK;
  ctx.fillRect(PLAYFIELD_X - 4, py - 5, PLAYFIELD_WIDTH + 8, 3);
}

function renderTopHudContent(ctx, state, t) {
  // Left corner: Glowing Moon + Dizzy egg mascot
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.beginPath();
  ctx.arc(54, 46, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C64_PALETTE.GREY_LIGHT;
  ctx.fillRect(46, 40, 4, 3);
  ctx.fillRect(55, 50, 5, 3);
  drawEggHero(ctx, 92, 48, 1, t, false, true);

  // Right corner: Dizzy egg mascot + wispy moonlit clouds
  drawEggHero(ctx, CANVAS_WIDTH - 92, 48, -1, t, false, true);
  ctx.fillStyle = C64_PALETTE.GREY_LIGHT;
  ctx.fillRect(CANVAS_WIDTH - 70, 38, 22, 3);
  ctx.fillRect(CANVAS_WIDTH - 62, 44, 18, 2);
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.fillRect(CANVAS_WIDTH - 66, 35, 12, 3);

  // SCORE (left of center title)
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 11px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.GREEN_LIGHT;
  ctx.fillText('SCORE', 178, 34);
  ctx.font = '900 14px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.GOLD;
  ctx.fillText(String(state.score).padStart(6, '0'), 178, 50);

  // Centered iconic DIZZY bitmap header
  ctx.font = '900 28px "Courier New", Impact, monospace';
  ctx.fillStyle = C64_PALETTE.GREY_MID;
  ctx.fillText('DIZZY', CANVAS_WIDTH / 2 + 2, 47);
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.fillText('DIZZY', CANVAS_WIDTH / 2, 45);
  ctx.strokeStyle = C64_PALETTE.GREY_MID;
  ctx.lineWidth = 0.8;
  ctx.strokeText('DIZZY', CANVAS_WIDTH / 2, 45);

  // LIVES (right of center title)
  ctx.font = 'italic 900 11px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.GREEN_LIGHT;
  ctx.fillText(state.practiceMode ? 'PRACTICE' : 'LIVES', 462, 34);

  if (state.practiceMode) {
    ctx.font = '900 17px "Courier New", monospace';
    ctx.fillStyle = C64_PALETTE.CYAN;
    ctx.fillText('∞', 462, 52);
  } else {
    const shown = Math.min(state.lives, 5);
    const startX = 462 - ((shown - 1) * 14) / 2;
    for (let i = 0; i < shown; i++) {
      drawMiniLifeEgg(ctx, startX + i * 14, 46);
    }
  }

  // HOLDING label + active item name in classic C64 magenta/purple
  ctx.font = 'italic 900 11px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.GREEN_LIGHT;
  ctx.fillText('HOLDING', CANVAS_WIDTH / 2, 65);

  const activeId = state.inventory[state.selectedSlot];
  ctx.font = 'italic 900 12px "Courier New", monospace';
  ctx.fillStyle = activeId ? C64_PALETTE.PURPLE_BRIGHT : C64_PALETTE.GREY_MID;
  ctx.fillText(
    activeId ? ITEMS[activeId].name.toUpperCase() : 'NOTHING',
    CANVAS_WIDTH / 2,
    80,
  );

  // Compact left/right sub-HUD bars in the lower canopy (Stars, Health, 3-Slot Selector)
  if (state.status !== 'title') {
    ctx.textAlign = 'left';
    ctx.font = 'bold 9px "Courier New", monospace';
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.fillText(`★ ${state.collectedStars.size}/${TOTAL_STARS}`, 128, 76);

    // Compact health bar
    const hpW = 68;
    const hpPct = Math.max(0, state.health / MAX_HEALTH);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(128, 82, hpW, 6);
    ctx.fillStyle = hpPct > 0.4 ? C64_PALETTE.GREEN_LIGHT : C64_PALETTE.RED_BRIGHT;
    ctx.fillRect(128, 82, hpW * hpPct, 6);
    ctx.strokeStyle = C64_PALETTE.GREY_MID;
    ctx.lineWidth = 1;
    ctx.strokeRect(128, 82, hpW, 6);

    // Compact 3-slot inventory icons on right (clickable)
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const sx = 432 + i * 24;
      const sy = 67;
      const active = i === state.selectedSlot;
      ctx.fillStyle = '#111111';
      ctx.fillRect(sx, sy, 20, 20);
      ctx.strokeStyle = active ? C64_PALETTE.GOLD : C64_PALETTE.GREY_MID;
      ctx.lineWidth = active ? 1.5 : 1;
      ctx.strokeRect(sx, sy, 20, 20);
      const itemId = state.inventory[i];
      if (itemId) {
        drawItemIcon(ctx, itemId, sx + 3, sy + 3, 14);
      }
    }
  } else {
    ctx.font = 'bold 9px "Courier New", monospace';
    ctx.fillStyle = C64_PALETTE.CYAN;
    ctx.fillText(`HI-SCORE ${String(state.highScore).padStart(6, '0')}`, CANVAS_WIDTH / 2, 92);
  }
}

function drawMiniLifeEgg(ctx, cx, cy) {
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(cx - 2, cy - 2, 1.5, 2);
  ctx.fillRect(cx + 0.5, cy - 2, 1.5, 2);
}

function renderTitleScreen(ctx, state, t) {
  // Pure C64 black backdrop inside tree frame (matching pexy.io/game/dizzy title screen)
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  ctx.textAlign = 'center';
  ctx.font = 'italic 900 13px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.fillText('CODE MASTERS', PLAYFIELD_WIDTH / 2, 22);
  ctx.font = 'italic 900 11px "Courier New", monospace';
  ctx.fillText('PRESENTS', PLAYFIELD_WIDTH / 2, 35);

  // Red-bordered DIZZY! plaque
  ctx.strokeStyle = C64_PALETTE.RED_BRIGHT;
  ctx.lineWidth = 2;
  ctx.strokeRect(164, 44, 184, 24);
  ctx.fillStyle = C64_PALETTE.RED;
  ctx.fillRect(160, 54, 4, 4);
  ctx.fillRect(348, 54, 4, 4);

  ctx.font = 'italic 900 18px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.fillText('DIZZY!', PLAYFIELD_WIDTH / 2, 62);

  ctx.font = 'italic 900 13px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.GREY_LIGHT;
  ctx.fillText('THE ULTIMATE CARTOON ADVENTURE', PLAYFIELD_WIDTH / 2, 84);

  // Green/yellow-bordered Oliver Twins plaque
  ctx.strokeStyle = C64_PALETTE.GREEN;
  ctx.lineWidth = 2;
  ctx.strokeRect(116, 94, 280, 38);
  ctx.strokeStyle = C64_PALETTE.YELLOW;
  ctx.lineWidth = 1;
  ctx.strokeRect(120, 97, 272, 32);

  ctx.font = 'italic 900 12px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.YELLOW;
  ctx.fillText('DEVISED+WRITTEN BY', PLAYFIELD_WIDTH / 2, 111);
  ctx.fillStyle = C64_PALETTE.GREEN_LIGHT;
  ctx.fillText('THE OLIVER TWINS', PLAYFIELD_WIDTH / 2, 125);

  // Three classic pixel statues/castle along bottom of title screen
  drawTitlePedestalStatue(ctx, 112, 182, 'wizard');
  drawTitlePixelCastle(ctx, PLAYFIELD_WIDTH / 2, 180);
  drawTitlePedestalStatue(ctx, 400, 182, 'skull');

  // SPACE OR FIRE TO START
  ctx.font = 'italic 900 14px "Courier New", monospace';
  ctx.fillStyle = Math.sin(t * 5) > -0.2 ? C64_PALETTE.WHITE : C64_PALETTE.GOLD;
  ctx.fillText('SPACE OR FIRE', PLAYFIELD_WIDTH / 2, 228);
  ctx.fillText('TO START', PLAYFIELD_WIDTH / 2, 244);
}

function drawTitlePedestalStatue(ctx, cx, baseY, kind) {
  // Purple stepped stone pedestal
  ctx.fillStyle = C64_PALETTE.PURPLE;
  ctx.fillRect(cx - 26, baseY + 14, 52, 16);
  ctx.fillRect(cx - 20, baseY + 8, 40, 8);
  ctx.fillStyle = C64_PALETTE.PURPLE_BRIGHT;
  ctx.fillRect(cx - 24, baseY + 14, 48, 3);
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(cx - 10, baseY + 18, 20, 10);

  // Golden figure on top
  ctx.fillStyle = C64_PALETTE.GOLD;
  if (kind === 'wizard') {
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 30);
    ctx.lineTo(cx + 14, baseY + 8);
    ctx.lineTo(cx - 14, baseY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C64_PALETTE.BROWN;
    ctx.fillRect(cx - 4, baseY - 18, 8, 6);
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.fillRect(cx - 5, baseY - 26, 10, 8);
  } else {
    ctx.beginPath();
    ctx.arc(cx, baseY - 10, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C64_PALETTE.BROWN_DARK;
    ctx.fillRect(cx - 9, baseY - 15, 6, 6);
    ctx.fillRect(cx + 3, baseY - 15, 6, 6);
    ctx.fillRect(cx - 6, baseY - 4, 12, 4);
  }
}

function drawTitlePixelCastle(ctx, cx, baseY) {
  const cMain = C64_PALETTE.CYAN;
  const cLight = C64_PALETTE.WHITE;
  const cDark = '#2b6a72';

  // Keep & side towers
  ctx.fillStyle = cDark;
  ctx.fillRect(cx - 44, baseY - 16, 88, 36);
  ctx.fillStyle = cMain;
  ctx.fillRect(cx - 38, baseY - 24, 18, 44);
  ctx.fillRect(cx + 20, baseY - 24, 18, 44);
  ctx.fillRect(cx - 18, baseY - 38, 36, 58);

  // Spire & battlements
  ctx.beginPath();
  ctx.moveTo(cx, baseY - 56);
  ctx.lineTo(cx + 12, baseY - 38);
  ctx.lineTo(cx - 12, baseY - 38);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = cLight;
  for (let x = cx - 40; x <= cx + 34; x += 10) {
    ctx.fillRect(x, baseY - 26, 5, 4);
  }
  // Arched castle gate
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(cx - 7, baseY + 2, 14, 18);
  ctx.beginPath();
  ctx.arc(cx, baseY + 2, 7, Math.PI, 0);
  ctx.fill();
}

function renderBackdrop(ctx, roomDef, retro, t) {
  const theme = roomDef.theme;

  if (retro) {
    // Authentic C64 high-contrast black night sky (matching pexy.io/game/dizzy)
    if (theme === 'cabin') {
      ctx.fillStyle = '#481a0c';
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
      ctx.fillStyle = '#2d0e06';
      for (let x = 0; x < PLAYFIELD_WIDTH; x += 16) {
        ctx.fillRect(x, 0, 2, PLAYFIELD_HEIGHT);
      }
      return;
    }

    ctx.fillStyle = theme === 'palace' ? '#140c34' : C64_PALETTE.BLACK;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

    if (theme === 'day' || theme === 'night' || theme === 'dusk') {
      // Crisp C64 speckled white clouds drifting across the black sky
      for (let i = 0; i < 3; i++) {
        const cx = ((i * 195 + t * 10 + 70) % (PLAYFIELD_WIDTH + 110)) - 55;
        const cy = 20 + (i % 2) * 16;
        drawC64PixelCloud(ctx, cx, cy);
      }
    }
    if (theme === 'palace') {
      for (let i = 0; i < 24; i++) {
        const sx = (i * 83 + 17) % PLAYFIELD_WIDTH;
        const sy = (i * 47 + 11) % 180;
        ctx.fillStyle = i % 2 === 0 ? C64_PALETTE.GOLD : C64_PALETTE.CYAN;
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
    return;
  }

  // Optional HD mode (still framed by the tree border & top HUD)
  if (theme === 'day') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, '#071426');
    grad.addColorStop(0.6, '#102a43');
    grad.addColorStop(1, '#1c3d5a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    for (let i = 0; i < 3; i++) {
      const cx = ((i * 185 + t * 10 + 60) % (PLAYFIELD_WIDTH + 100)) - 50;
      const cy = 22 + (i % 2) * 18;
      drawC64PixelCloud(ctx, cx, cy);
    }
  } else if (theme === 'night') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, '#050b2c');
    grad.addColorStop(1, '#13245e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  } else if (theme === 'cabin') {
    ctx.fillStyle = '#5c1f0e';
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    ctx.strokeStyle = '#3b1106';
    ctx.lineWidth = 1;
    for (let x = 0; x < PLAYFIELD_WIDTH; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, PLAYFIELD_HEIGHT);
      ctx.stroke();
    }
  } else if (theme === 'mine' || theme === 'grotto') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, theme === 'grotto' ? '#081c2e' : '#08070f');
    grad.addColorStop(1, theme === 'grotto' ? '#0d3652' : '#181222');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  } else if (theme === 'dusk') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, '#140c2c');
    grad.addColorStop(1, '#2b184a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  } else if (theme === 'palace') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, '#240b4c');
    grad.addColorStop(0.6, '#581c87');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  }
}

function drawC64PixelCloud(ctx, x, y) {
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.fillRect(Math.round(x + 12), y, 32, 8);
  ctx.fillRect(Math.round(x + 4), y + 4, 48, 8);
  ctx.fillRect(Math.round(x), y + 8, 56, 6);
  ctx.fillStyle = C64_PALETTE.GREY_LIGHT;
  ctx.fillRect(Math.round(x + 4), y + 14, 46, 3);
  ctx.fillRect(Math.round(x + 14), y + 17, 26, 2);
}

function renderDecorations(ctx, roomDef, state, t) {
  for (const d of roomDef.decorations || []) {
    const x = d.col * TILE_SIZE;
    const y = d.row * TILE_SIZE;

    if (d.type === 'forest_tree') {
      // Giant gnarled C64 tree with lush green pixel canopy (matching Screen 1 & Screen 2)
      const trunkW = 36;
      const trunkH = 92;
      ctx.fillStyle = C64_PALETTE.RED;
      ctx.fillRect(x - 10, y - trunkH + 16, trunkW, trunkH);
      ctx.fillStyle = C64_PALETTE.ORANGE;
      ctx.fillRect(x - 4, y - trunkH + 20, 10, trunkH - 12);
      ctx.fillStyle = C64_PALETTE.BROWN_DARK;
      ctx.fillRect(x + 12, y - trunkH + 24, 6, trunkH - 18);
      // Roots
      ctx.fillStyle = C64_PALETTE.RED;
      ctx.fillRect(x - 20, y + 6, 56, 10);
      // Expressive face/knot
      ctx.fillStyle = C64_PALETTE.BROWN_DARK;
      ctx.fillRect(x - 2, y - 34, 6, 5);
      ctx.fillRect(x + 10, y - 34, 6, 5);
      ctx.fillRect(x + 2, y - 24, 10, 4);

      // Multi-cluster C64 green pixel canopy
      const puffs = [
        [x - 28, y - 96, 38, 28],
        [x + 6, y - 108, 44, 34],
        [x + 36, y - 94, 34, 28],
        [x - 16, y - 76, 46, 24],
        [x + 20, y - 74, 42, 24],
      ];
      for (const [px, py, pw, ph] of puffs) {
        ctx.fillStyle = '#1f5e1a';
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = C64_PALETTE.GREEN;
        ctx.fillRect(px + 3, py + 2, pw - 6, ph - 6);
        ctx.fillStyle = C64_PALETTE.GREEN_LIGHT;
        ctx.fillRect(px + 6, py + 4, pw - 14, 5);
        ctx.fillRect(px + 8, py + 11, pw - 18, 3);
      }
    } else if (d.type === 'fence') {
      ctx.fillStyle = C64_PALETTE.RED;
      ctx.fillRect(x, y + 6, d.w * TILE_SIZE, 3);
      ctx.fillRect(x, y + 12, d.w * TILE_SIZE, 3);
      for (let i = 0; i < d.w * 2; i++) {
        ctx.fillStyle = i % 2 === 0 ? C64_PALETTE.ORANGE : C64_PALETTE.RED;
        ctx.fillRect(x + i * 8 + 2, y, 4, 18);
      }
    } else if (d.type === 'well') {
      // Classic yellow-brick wishing well with pitched brown roof (Screen 1 center)
      ctx.fillStyle = C64_PALETTE.GOLD;
      ctx.fillRect(x, y + 16, 36, 16);
      ctx.fillStyle = C64_PALETTE.BROWN_DARK;
      for (let r = 0; r < 3; r++) {
        const yy = y + 16 + r * 5;
        ctx.fillRect(x, yy, 36, 1);
        for (let c = (r % 2) * 6; c < 36; c += 12) {
          ctx.fillRect(x + c, yy, 1, 5);
        }
      }
      // Roof posts & pitched roof
      ctx.fillStyle = C64_PALETTE.ORANGE;
      ctx.fillRect(x + 4, y + 2, 3, 14);
      ctx.fillRect(x + 29, y + 2, 3, 14);
      ctx.fillStyle = C64_PALETTE.RED;
      ctx.beginPath();
      ctx.moveTo(x - 4, y + 4);
      ctx.lineTo(x + 18, y - 10);
      ctx.lineTo(x + 40, y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = C64_PALETTE.ORANGE;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (d.type === 'cauldron') {
      // Bubbling cyan C64 cauldron with fire underneath (Screen 1 right)
      const lit = state.solvedPuzzles.has('thaw_denzil') || state.inventory.includes('match');
      if (lit) {
        const f = Math.sin(t * 14) > 0;
        ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
        ctx.fillRect(x + 2, y + 11, 20, 5);
        ctx.fillStyle = f ? C64_PALETTE.GOLD : C64_PALETTE.ORANGE;
        ctx.fillRect(x + 5, y + 9, 14, 4);
      } else {
        ctx.fillStyle = C64_PALETTE.GREY_LIGHT;
        ctx.fillRect(x + 3, y + 12, 18, 4);
        ctx.fillStyle = C64_PALETTE.GREY_MID;
        ctx.fillRect(x + 6, y + 10, 12, 3);
      }
      // Pot body
      ctx.fillStyle = C64_PALETTE.CYAN;
      ctx.beginPath();
      ctx.arc(x + 12, y + 4, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d6870';
      ctx.fillRect(x + 2, y - 6, 20, 4);
      ctx.fillStyle = C64_PALETTE.WHITE;
      ctx.fillRect(x + 4, y - 5, 16, 2);
      // Stir stick & rising bubble
      ctx.strokeStyle = C64_PALETTE.ORANGE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, y - 4);
      ctx.lineTo(x + 3, y - 13);
      ctx.stroke();
      const bY = y - 10 - ((t * 16) % 10);
      ctx.fillStyle = C64_PALETTE.CYAN;
      ctx.fillRect(x + 13, Math.round(bY), 3, 3);
    } else if (d.type === 'credit_sign') {
      // Wooden-framed red/black C64 plaque (matching Screen 2 banner)
      const w = (d.w || 8) * TILE_SIZE;
      ctx.fillStyle = C64_PALETTE.BLACK;
      ctx.fillRect(x, y, w, 24);
      ctx.strokeStyle = C64_PALETTE.RED;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, 24);
      ctx.fillStyle = C64_PALETTE.ORANGE;
      ctx.fillRect(x + 10, y - 6, 3, 6);
      ctx.fillRect(x + w - 13, y - 6, 3, 6);
      ctx.font = 'bold 9px "Courier New", monospace';
      ctx.fillStyle = C64_PALETTE.WHITE;
      ctx.textAlign = 'center';
      ctx.fillText(d.text || 'OLIVER TWINS', x + w / 2, y + 15);
    } else if (d.type === 'yellow_bush') {
      ctx.fillStyle = C64_PALETTE.GOLD;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 16);
      ctx.lineTo(x + 6, y + 2);
      ctx.lineTo(x + 12, y + 10);
      ctx.lineTo(x + 18, y);
      ctx.lineTo(x + 24, y + 10);
      ctx.lineTo(x + 30, y + 3);
      ctx.lineTo(x + 32, y + 16);
      ctx.closePath();
      ctx.fill();
    } else if (d.type === 'cabin') {
      // Purple-planked hut with yellow curved roof (matching Screen 1 & Screen 2 hut)
      const w = d.w * TILE_SIZE;
      const h = d.h * TILE_SIZE;
      ctx.fillStyle = C64_PALETTE.PURPLE;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#531e60';
      for (let px = x + 6; px < x + w; px += 8) {
        ctx.fillRect(px, y, 2, h);
      }
      // Yellow curved roof
      ctx.fillStyle = C64_PALETTE.GOLD;
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 2);
      ctx.quadraticCurveTo(x + w / 2, y - 22, x + w + 6, y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C64_PALETTE.YELLOW;
      ctx.fillRect(x + 4, y - 4, w - 8, 3);
      // Window
      ctx.fillStyle = C64_PALETTE.BLACK;
      ctx.fillRect(x + 12, y + 16, 20, 16);
      ctx.strokeStyle = C64_PALETTE.YELLOW;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 12, y + 16, 20, 16);
    } else if (d.type === 'denzil_bed') {
      ctx.fillStyle = C64_PALETTE.ORANGE;
      ctx.fillRect(x, y + 4, 82, 28);
      ctx.fillStyle = C64_PALETTE.BROWN_DARK;
      ctx.fillRect(x - 2, y - 4, 14, 36);
      ctx.fillStyle = C64_PALETTE.GREEN;
      ctx.fillRect(x + 12, y + 14, 68, 10);
      ctx.fillStyle = C64_PALETTE.WHITE;
      ctx.fillRect(x + 12, y + 4, 24, 10);
      ctx.font = 'bold 9px "Courier New", monospace';
      ctx.fillStyle = C64_PALETTE.GOLD;
      ctx.textAlign = 'left';
      ctx.fillText('DENZIL', x + 20, y + 2);
    } else if (d.type === 'window') {
      ctx.fillStyle = C64_PALETTE.CYAN;
      ctx.fillRect(x, y, 28, 30);
      ctx.strokeStyle = C64_PALETTE.BROWN_DARK;
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 28, 30);
      ctx.beginPath();
      ctx.moveTo(x + 14, y);
      ctx.lineTo(x + 14, y + 30);
      ctx.moveTo(x, y + 15);
      ctx.lineTo(x + 28, y + 15);
      ctx.stroke();
    } else if (d.type === 'heart_plaque') {
      ctx.fillStyle = C64_PALETTE.PURPLE_BRIGHT;
      ctx.beginPath();
      ctx.arc(x + 5, y + 4, 4, 0, Math.PI * 2);
      ctx.arc(x + 11, y + 4, 4, 0, Math.PI * 2);
      ctx.lineTo(x + 8, y + 13);
      ctx.fill();
    } else if (d.type === 'flowers') {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = C64_PALETTE.GREEN;
        ctx.fillRect(x + i * 10 + 3, y + 10, 2, 6);
        ctx.fillStyle = i % 2 === 0 ? C64_PALETTE.GOLD : C64_PALETTE.PURPLE_BRIGHT;
        ctx.fillRect(x + i * 10 + 2, y + 7, 4, 4);
      }
    } else if (d.type === 'pirate_ship') {
      ctx.fillStyle = C64_PALETTE.ORANGE;
      ctx.beginPath();
      ctx.moveTo(x, y + 16);
      ctx.lineTo(x + 205, y + 16);
      ctx.lineTo(x + 185, y + 66);
      ctx.lineTo(x + 18, y + 66);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C64_PALETTE.WHITE;
      ctx.fillRect(x + 84, y - 55, 42, 46);
    } else if (d.type === 'torch' || d.type === 'sconce') {
      ctx.fillStyle = C64_PALETTE.ORANGE;
      ctx.fillRect(x + 6, y + 8, 4, 12);
      ctx.fillStyle = Math.sin(t * 14 + x) > 0 ? C64_PALETTE.RED_BRIGHT : C64_PALETTE.GOLD;
      ctx.beginPath();
      ctx.arc(x + 8, y + 6, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'awning') {
      for (let i = 0; i < d.w; i++) {
        ctx.fillStyle = i % 2 === 0 ? C64_PALETTE.RED_BRIGHT : C64_PALETTE.WHITE;
        ctx.fillRect(x + i * TILE_SIZE, y + 2, TILE_SIZE, 10);
      }
    }
  }
}

function renderTiles(ctx, roomDef, roomState, retro, t) {
  const grid = roomState.grid;
  const zone = roomDef.zone;

  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const ch = grid[r][c];
      if (ch === TILE.EMPTY || ch === TILE.BARRIER) continue;
      const x = c * TILE_SIZE;
      const y = r * TILE_SIZE;

      if (ch === TILE.TRUNK) {
        ctx.fillStyle = C64_PALETTE.RED;
        ctx.fillRect(x + 2, y, TILE_SIZE - 4, TILE_SIZE);
        ctx.fillStyle = C64_PALETTE.ORANGE;
        ctx.fillRect(x + 4, y, 3, TILE_SIZE);
        ctx.fillStyle = C64_PALETTE.BROWN_DARK;
        ctx.fillRect(x + 10, y + ((r * 5) % 8), 2, 6);
      } else if (ch === TILE.GROUND) {
        if (zone === 'village' || zone === 'forest' || zone === 'meadow' || zone === 'market') {
          const isTop = r > 0 && grid[r - 1][c] !== TILE.GROUND;
          // Classic C64 speckled red-brown root/earth texture
          ctx.fillStyle = C64_PALETTE.BROWN_DARK;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = C64_PALETTE.RED;
          ctx.fillRect(x + 1, y + 3, 5, 4);
          ctx.fillRect(x + 9, y + 6, 5, 4);
          ctx.fillRect(x + 4, y + 11, 6, 4);
          ctx.fillStyle = C64_PALETTE.ORANGE;
          ctx.fillRect(x + 2, y + 4, 2, 2);
          ctx.fillRect(x + 11, y + 11, 2, 2);
          if (isTop) {
            ctx.fillStyle = C64_PALETTE.GREEN;
            ctx.fillRect(x, y, TILE_SIZE, 6);
            ctx.fillStyle = C64_PALETTE.GREEN_LIGHT;
            ctx.fillRect(x + 1, y, 4, 3);
            ctx.fillRect(x + 8, y, 5, 3);
          }
        } else if (zone === 'cabin') {
          ctx.fillStyle = C64_PALETTE.RED;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = C64_PALETTE.BROWN_DARK;
          ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        } else if (zone === 'pirate') {
          ctx.fillStyle = c >= 17 ? C64_PALETTE.ORANGE : C64_PALETTE.GOLD;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.fillStyle = C64_PALETTE.BROWN_DARK;
          ctx.fillRect(x + 2, y + 6, 3, 2);
          ctx.fillRect(x + 10, y + 11, 3, 2);
        } else {
          ctx.fillStyle = zone === 'mine' ? '#2c3448' : C64_PALETTE.BLUE;
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = C64_PALETTE.BLACK;
          ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        }
      } else if (ch === TILE.PLATFORM) {
        const isForest = zone === 'village' || zone === 'canopy' || zone === 'forest' || zone === 'meadow';
        if (isForest) {
          ctx.fillStyle = C64_PALETTE.ORANGE;
          ctx.fillRect(x, y, TILE_SIZE, 6);
          ctx.fillStyle = C64_PALETTE.GREEN;
          ctx.fillRect(x, y, TILE_SIZE, 2);
          ctx.fillStyle = C64_PALETTE.RED;
          ctx.fillRect(x + 3, y + 6, 3, 3);
          ctx.fillRect(x + 11, y + 6, 3, 4);
        } else if (zone === 'palace') {
          ctx.fillStyle = C64_PALETTE.CYAN;
          ctx.fillRect(x, y, TILE_SIZE, 6);
          ctx.fillStyle = C64_PALETTE.WHITE;
          ctx.fillRect(x, y, TILE_SIZE, 2);
        } else {
          ctx.fillStyle = retro ? C64_PALETTE.GREY_MID : '#64748b';
          ctx.fillRect(x, y, TILE_SIZE, 6);
          ctx.fillStyle = C64_PALETTE.GREY_LIGHT;
          ctx.fillRect(x, y, TILE_SIZE, 2);
        }
      } else if (ch === TILE.LADDER) {
        ctx.fillStyle = C64_PALETTE.ORANGE;
        ctx.fillRect(x + 3, y, 2, TILE_SIZE);
        ctx.fillRect(x + 11, y, 2, TILE_SIZE);
        ctx.fillStyle = C64_PALETTE.GOLD;
        ctx.fillRect(x + 3, y + 3, 10, 2);
        ctx.fillRect(x + 3, y + 11, 10, 2);
      } else if (ch === TILE.WATER) {
        const wave = Math.sin(t * 4 + c * 0.6) * 1.5;
        ctx.fillStyle = 'rgba(64, 49, 141, 0.72)';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        if (r > 0 && grid[r - 1][c] !== TILE.WATER) {
          ctx.fillStyle = C64_PALETTE.CYAN;
          ctx.fillRect(x, y + wave, TILE_SIZE, 3);
        }
      } else if (ch === TILE.HAZARD) {
        ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
        ctx.beginPath();
        ctx.moveTo(x + 1, y + TILE_SIZE);
        ctx.lineTo(x + 8, y + 4);
        ctx.lineTo(x + 15, y + TILE_SIZE);
        ctx.fill();
      } else if (ch === TILE.CUSHION) {
        ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
        roundRect(ctx, x, y + 6, TILE_SIZE, 10, 4);
        ctx.fill();
        ctx.fillStyle = C64_PALETTE.GOLD;
        ctx.fillRect(x + 2, y + 8, TILE_SIZE - 4, 2);
      }
    }
  }
}

function renderZiplines(ctx, roomDef) {
  for (const z of roomDef.ziplines || []) {
    const sx = z.startCol * TILE_SIZE + 8;
    const sy = z.startRow * TILE_SIZE + 4;
    const ex = z.endCol * TILE_SIZE + 8;
    const ey = z.endRow * TILE_SIZE + 4;
    ctx.strokeStyle = C64_PALETTE.WHITE;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C64_PALETTE.GREY_MID;
    ctx.fillRect(ex - 4, ey - 4, 8, 8);
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
  }
}

function renderDoorsAndInteractables(ctx, roomDef, state) {
  for (const door of roomDef.doors || []) {
    const x = door.col * TILE_SIZE;
    const y = door.row * TILE_SIZE - 8;
    ctx.fillStyle = C64_PALETTE.BLACK;
    roundRect(ctx, x, y, 16, 24, 6);
    ctx.fill();
    ctx.strokeStyle = C64_PALETTE.GOLD;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.fillRect(x + 11, y + 12, 2, 2);
  }

  for (const obj of roomDef.interactables || []) {
    const x = obj.col * TILE_SIZE;
    const y = obj.row * TILE_SIZE;
    const opened = state.solvedPuzzles.has(obj.puzzleId);
    ctx.fillStyle = C64_PALETTE.ORANGE;
    ctx.fillRect(x, y + 4, 16, 12);
    ctx.fillStyle = opened ? C64_PALETTE.GOLD : C64_PALETTE.YELLOW;
    ctx.fillRect(x, opened ? y : y + 4, 16, 4);
    ctx.fillStyle = C64_PALETTE.WHITE;
    ctx.fillRect(x + 6, y + 8, 4, 4);
  }
}

function renderStars(ctx, roomDef, state, t) {
  for (const star of roomDef.stars || []) {
    if (state.collectedStars.has(star.id)) continue;
    const cx = star.col * TILE_SIZE + 8;
    const cy = star.row * TILE_SIZE + 8 + Math.sin(t * 4 + star.col) * 2;
    drawFivePointStar(ctx, cx, cy, 6.5, 3, C64_PALETTE.GOLD, C64_PALETTE.WHITE);
  }
}

function drawFivePointStar(ctx, cx, cy, outerR, innerR, fill, stroke) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function renderWorldItems(ctx, state, t) {
  for (const item of state.worldItems) {
    if (item.roomId !== state.currentRoomId) continue;
    const bob = Math.sin(t * 4 + item.x) * 1.5;
    drawItemIcon(ctx, item.id, item.x, item.y + bob, 14);
  }
}

function drawItemIcon(ctx, itemId, x, y, size = 14) {
  ctx.save();
  const s = size;
  if (itemId === 'match') {
    ctx.fillStyle = C64_PALETTE.YELLOW;
    ctx.fillRect(x + s * 0.4, y + 3, 3, s - 4);
    ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
    ctx.beginPath();
    ctx.arc(x + s * 0.4 + 1.5, y + 3, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'straw') {
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.fillRect(x + 1, y + s * 0.4, s - 2, s * 0.45);
    ctx.strokeStyle = C64_PALETTE.ORANGE;
    ctx.strokeRect(x + 1, y + s * 0.4, s - 2, s * 0.45);
  } else if (itemId === 'cymbals') {
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.beginPath();
    ctx.arc(x + s * 0.35, y + s * 0.55, s * 0.28, 0, Math.PI * 2);
    ctx.arc(x + s * 0.68, y + s * 0.45, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'weedkiller') {
    ctx.fillStyle = C64_PALETTE.PURPLE_BRIGHT;
    ctx.fillRect(x + 3, y + 4, s - 6, s - 5);
    ctx.fillStyle = C64_PALETTE.WHITE;
    ctx.fillRect(x + 5, y + 1, s - 10, 3);
  } else if (itemId === 'ham') {
    ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
    ctx.beginPath();
    ctx.ellipse(x + s * 0.55, y + s * 0.5, s * 0.38, s * 0.26, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C64_PALETTE.WHITE;
    ctx.fillRect(x + 1, y + s * 0.45, 4, 3);
  } else if (itemId === 'gold_coin') {
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.beginPath();
    ctx.arc(x + s / 2, y + s / 2, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C64_PALETTE.WHITE;
    ctx.stroke();
  } else if (itemId === 'plank') {
    ctx.fillStyle = C64_PALETTE.ORANGE;
    ctx.fillRect(x + 1, y + s * 0.35, s - 2, s * 0.35);
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.fillRect(x + 1, y + s * 0.35, s - 2, 2);
  } else if (itemId === 'flippers') {
    ctx.fillStyle = C64_PALETTE.CYAN;
    ctx.fillRect(x + 2, y + 3, 5, s - 5);
    ctx.fillRect(x + 8, y + 3, 5, s - 5);
  } else if (itemId === 'silver_key' || itemId === 'brass_key') {
    ctx.fillStyle = itemId === 'silver_key' ? C64_PALETTE.WHITE : C64_PALETTE.GOLD;
    ctx.beginPath();
    ctx.arc(x + 4, y + s / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 7, y + s / 2 - 1, s - 8, 2.5);
    ctx.fillRect(x + s - 4, y + s / 2, 2, 3);
  } else if (itemId === 'bucket') {
    ctx.fillStyle = C64_PALETTE.CYAN;
    ctx.fillRect(x + 3, y + 4, s - 6, s - 5);
    ctx.strokeStyle = C64_PALETTE.WHITE;
    ctx.beginPath();
    ctx.arc(x + s / 2, y + 4, 4, Math.PI, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function renderBarriers(ctx, roomDef, state, t) {
  for (const b of roomDef.barriers || []) {
    if (state.solvedPuzzles.has(b.puzzleId)) continue;
    const x = b.col * TILE_SIZE;
    const y = b.row * TILE_SIZE;
    if (b.sprite === 'weed') {
      ctx.fillStyle = C64_PALETTE.GREEN;
      ctx.fillRect(x + 2, y - 36, 12, 52);
      ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
      ctx.beginPath();
      ctx.arc(x + 8, y - 30 + Math.sin(t * 6) * 3, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.sprite === 'boar') {
      ctx.fillStyle = C64_PALETTE.RED;
      roundRect(ctx, x - 6, y - 6, 24, 18, 6);
      ctx.fill();
      ctx.fillStyle = C64_PALETTE.WHITE;
      ctx.fillRect(x - 8, y + 2, 5, 3);
      ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
      ctx.fillRect(x - 2, y - 2, 3, 3);
    } else if (b.sprite === 'fire') {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 === 0 ? C64_PALETTE.RED_BRIGHT : C64_PALETTE.GOLD;
        ctx.beginPath();
        ctx.arc(x + 8, y - i * 11 + Math.sin(t * 14 + i) * 2, 9 - i * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.sprite === 'iron_gate') {
      ctx.fillStyle = C64_PALETTE.GREY_LIGHT;
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x + 3 + i * 5, y - 32, 2, 48);
      }
      ctx.fillRect(x, y - 16, 16, 3);
    } else if (b.sprite === 'star_barrier') {
      const pulse = 0.45 + 0.35 * Math.sin(t * 6);
      ctx.fillStyle = `rgba(200, 112, 232, ${pulse.toFixed(2)})`;
      ctx.fillRect(x - 32, y - 16, 96, 32);
      ctx.strokeStyle = C64_PALETTE.GOLD;
      ctx.strokeRect(x - 32, y - 16, 96, 32);
    } else if (b.sprite === 'moat_gap') {
      ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
      ctx.font = 'bold 8px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NO BRIDGE', x + 8, y - 6);
    }
  }
}

function renderNPCs(ctx, roomDef, state, t) {
  for (const npc of roomDef.npcs || []) {
    const x = npc.col * TILE_SIZE + 8;
    const y = npc.row * TILE_SIZE + 8;
    const solved = npc.puzzleId ? state.solvedPuzzles.has(npc.puzzleId) : false;
    drawNpcSprite(ctx, npc.sprite, x, y, solved);

    if (npc.id === 'denzil' && !solved) {
      ctx.fillStyle = 'rgba(103, 182, 189, 0.55)';
      ctx.strokeStyle = C64_PALETTE.WHITE;
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - 10, y - 14, 20, 24);
      ctx.strokeRect(x - 10, y - 14, 20, 24);
    }
    if (npc.id === 'daisy') {
      const boss = state.rooms.palace.boss;
      if (!boss || !boss.defeated) {
        ctx.strokeStyle = C64_PALETTE.GOLD;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 11, y - 14, 22, 24);
        ctx.beginPath();
        ctx.moveTo(x - 4, y - 14);
        ctx.lineTo(x - 4, y + 10);
        ctx.moveTo(x + 4, y - 14);
        ctx.lineTo(x + 4, y + 10);
        ctx.stroke();
      }
    }
  }
}

function drawNpcSprite(ctx, sprite, cx, cy, solved) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C64_PALETTE.BLACK;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (sprite === 'denzil') {
    ctx.fillStyle = C64_PALETTE.BLACK;
    ctx.fillRect(-5, -4, 4, 3);
    ctx.fillRect(1, -4, 4, 3);
    ctx.fillStyle = C64_PALETTE.CYAN;
    ctx.fillRect(-8, -5, 2, 6);
    ctx.fillRect(6, -5, 2, 6);
  } else if (sprite === 'dylan') {
    ctx.fillStyle = C64_PALETTE.GREEN;
    ctx.fillRect(-6, -8, 12, 3);
    ctx.fillStyle = C64_PALETTE.BLACK;
    ctx.fillRect(-3, -3, 2, 2);
    ctx.fillRect(1, -3, 2, 2);
  } else if (sprite === 'dozy') {
    ctx.fillStyle = C64_PALETTE.CYAN;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, -6);
    ctx.lineTo(solved ? 2 : 9, -12);
    ctx.fill();
    ctx.fillStyle = C64_PALETTE.BLACK;
    ctx.fillRect(-4, -2, 3, 1);
    ctx.fillRect(1, -2, 3, 1);
  } else if (sprite === 'dora' || sprite === 'daisy') {
    ctx.fillStyle = C64_PALETTE.PURPLE_BRIGHT;
    ctx.beginPath();
    ctx.arc(-4, -9, 3, 0, Math.PI * 2);
    ctx.arc(4, -9, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C64_PALETTE.BLACK;
    ctx.fillRect(-3, -3, 2, 2);
    ctx.fillRect(1, -3, 2, 2);
  } else if (sprite === 'troll') {
    ctx.fillStyle = C64_PALETTE.GREEN;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.fillRect(-4, 2, 2, 3);
    ctx.fillRect(2, 2, 2, 3);
  }
  ctx.restore();
}

function renderEnemiesAndBoss(ctx, roomState, state, t) {
  for (const e of roomState.enemies) {
    const cx = e.x + 8;
    const cy = e.y + 8;
    if (e.sprite === 'spider') {
      // Crisp white C64 silk thread & orange-brown spider (Screen 1)
      ctx.strokeStyle = C64_PALETTE.WHITE;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, e.minRow * TILE_SIZE - 16);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.fillStyle = C64_PALETTE.RED;
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = C64_PALETTE.ORANGE;
      ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i += 2) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + i * 7, cy - 3);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + i * 7, cy + 3);
        ctx.stroke();
      }
    } else if (e.sprite === 'butterfly' || e.sprite === 'bat' || e.sprite === 'wasp') {
      const flap = Math.sin(t * 16) * 4;
      ctx.fillStyle =
        e.sprite === 'bat'
          ? C64_PALETTE.BLUE_LIGHT
          : e.sprite === 'wasp'
          ? C64_PALETTE.GOLD
          : C64_PALETTE.PURPLE_BRIGHT;
      ctx.beginPath();
      ctx.ellipse(cx - 5, cy + flap * 0.3, 5, 3, -0.4, 0, Math.PI * 2);
      ctx.ellipse(cx + 5, cy + flap * 0.3, 5, 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C64_PALETTE.WHITE;
      ctx.fillRect(cx - 1.5, cy - 3, 3, 6);
    } else {
      ctx.fillStyle =
        e.sprite === 'crab'
          ? C64_PALETTE.RED_BRIGHT
          : e.sprite === 'jelly'
          ? C64_PALETTE.CYAN
          : C64_PALETTE.PURPLE_BRIGHT;
      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C64_PALETTE.WHITE;
      ctx.fillRect(cx - 3, cy - 2, 2, 2);
      ctx.fillRect(cx + 1, cy - 2, 2, 2);
    }
  }

  const boss = roomState.boss;
  if (boss) {
    for (const prism of boss.prisms) {
      const px = prism.col * TILE_SIZE + 8;
      const py = prism.row * TILE_SIZE + 8;
      ctx.fillStyle = prism.activated ? C64_PALETTE.GREY_MID : C64_PALETTE.GOLD;
      ctx.beginPath();
      ctx.moveTo(px, py - 8);
      ctx.lineTo(px + 7, py + 4);
      ctx.lineTo(px - 7, py + 4);
      ctx.closePath();
      ctx.fill();
    }

    if (!boss.defeated) {
      const bx = boss.x + 12;
      const by = boss.y + 12;
      ctx.fillStyle = boss.hurtTimer > 0 && Math.floor(t * 20) % 2 === 0 ? C64_PALETTE.WHITE : C64_PALETTE.PURPLE;
      ctx.beginPath();
      ctx.moveTo(bx, by - 14);
      ctx.lineTo(bx + 10, by + 12);
      ctx.lineTo(bx - 10, by + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = C64_PALETTE.GOLD;
      ctx.fillRect(bx - 4, by - 4, 3, 3);
      ctx.fillRect(bx + 2, by - 4, 3, 3);
    }
  }

  for (const proj of state.projectiles) {
    ctx.fillStyle = C64_PALETTE.GOLD;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function renderPlayer(ctx, state, t) {
  const p = state.player;
  if (p.invulnTimer > 0 && Math.floor(t * 18) % 2 === 0) return;

  const cx = p.x + PLAYER_W / 2;
  const cy = p.y + PLAYER_H / 2;

  ctx.save();
  ctx.translate(cx, cy);
  if (p.rollAngle !== 0) {
    ctx.rotate(p.rollAngle);
  }
  drawEggHero(ctx, 0, 0, p.facing, t, Math.abs(p.vx) > 5, false);
  ctx.restore();
}

function drawEggHero(ctx, cx, cy, facing, t, moving, hudBadge = false) {
  ctx.save();
  ctx.translate(cx, cy);
  const step = moving ? Math.sin(t * 18) * 2.5 : 0;

  if (!hudBadge) {
    // Classic red/white boots
    ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
    ctx.fillRect(-5, 5 + step, 4, 4);
    ctx.fillRect(1, 5 - step, 4, 4);
  }

  // Classic crisp white egg body
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.beginPath();
  ctx.ellipse(0, -1, 6.5, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C64_PALETTE.BLACK;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Iconic C64 RED boxing gloves
  ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
  ctx.beginPath();
  ctx.arc(-7, 1 - step * 0.5, 2.7, 0, Math.PI * 2);
  ctx.arc(7, 1 + step * 0.5, 2.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C64_PALETTE.BLACK;
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Expressive eyes & wide grin
  const eyeShift = facing * 1.3;
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(-2.6 + eyeShift, -4.5, 2, 3);
  ctx.fillRect(1.4 + eyeShift, -4.5, 2, 3);
  ctx.beginPath();
  ctx.arc(eyeShift, 1, 2.6, 0.1, Math.PI - 0.1);
  ctx.stroke();

  ctx.restore();
}

function renderParticles(ctx, particles) {
  for (const pt of particles.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    if (pt.shape === 'star') {
      drawFivePointStar(ctx, pt.x, pt.y, pt.size * 1.4, pt.size * 0.6, pt.color, pt.color);
    } else {
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.restore();
  }
}

function renderMineDarkness(ctx, state) {
  const px = state.player.x + PLAYER_W / 2;
  const py = state.player.y + PLAYER_H / 2;
  const grad = ctx.createRadialGradient(px, py, 28, px, py, 130);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(0.65, 'rgba(4, 6, 18, 0.58)');
  grad.addColorStop(1, 'rgba(2, 4, 12, 0.90)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
}

function renderDialogue(ctx, state) {
  if (!state.dialogue) return;
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
  ctx.strokeStyle = C64_PALETTE.RED;
  ctx.lineWidth = 2;
  roundRect(ctx, 20, 8, PLAYFIELD_WIDTH - 40, 38, 6);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = 'bold 9.5px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.GOLD;
  ctx.fillText(state.dialogue.speaker, 30, 22);

  ctx.font = 'bold 9px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.fillText(state.dialogue.text.slice(0, 74), 30, 36);
  ctx.restore();
}

function renderHocusPocus(ctx, state, t) {
  ctx.fillStyle = C64_PALETTE.BLACK;
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  ctx.fillStyle = '#fef3c7';
  roundRect(ctx, 32, 20, 210, 155, 8);
  ctx.fill();
  ctx.strokeStyle = C64_PALETTE.ORANGE;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.beginPath();
  ctx.ellipse(115, 52, 16, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C64_PALETTE.RED_BRIGHT;
  ctx.fillRect(130, 48, 16, 3);
  ctx.fillStyle = C64_PALETTE.PURPLE_BRIGHT;
  ctx.beginPath();
  ctx.arc(144, 62, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = 'italic 700 13px Georgia, serif';
  ctx.fillStyle = C64_PALETTE.BROWN_DARK;
  const lines = ['Hocus pocus', 'Busy wizzy', 'Conjure up', 'Another dizzy'];
  lines.forEach((line, i) => ctx.fillText(line, 137, 94 + i * 20));

  ctx.strokeStyle = C64_PALETTE.GOLD;
  ctx.lineWidth = 2;
  ctx.strokeRect(320, 32, 110, 130);
  ctx.fillStyle = C64_PALETTE.GOLD;
  ctx.beginPath();
  ctx.moveTo(352, 54);
  ctx.lineTo(398, 54);
  ctx.lineTo(375, 96);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(375, 96);
  ctx.lineTo(398, 140);
  ctx.lineTo(352, 140);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = NES_PALETTE.SKY_CYAN;
  ctx.fillRect(0, 198, PLAYFIELD_WIDTH, 42);
  ctx.fillStyle = C64_PALETTE.GREEN;
  ctx.fillRect(0, 236, PLAYFIELD_WIDTH, 20);
  drawEggHero(ctx, 215, 226, 1, t, false, false);
  drawEggHero(ctx, 295, 226, -1, t, false, false);
}

function renderOverlay(ctx, title, subtitle, accent) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.76)';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  ctx.fillStyle = 'rgba(10, 10, 14, 0.96)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, 88, 76, 336, 96, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 24px "Courier New", monospace';
  ctx.fillStyle = accent;
  ctx.fillText(title, PLAYFIELD_WIDTH / 2, 118);
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.fillText(subtitle, PLAYFIELD_WIDTH / 2, 148);
}

function renderVictoryOverlay(ctx, state, t) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  drawEggHero(ctx, 216, 118 + Math.sin(t * 5) * 4, 1, t, true, false);
  drawNpcSprite(ctx, 'daisy', 296, 118, true);

  ctx.textAlign = 'center';
  ctx.font = '900 22px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.GOLD;
  ctx.fillText('DAISY RESCUED!', PLAYFIELD_WIDTH / 2, 54);
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.WHITE;
  ctx.fillText(`Wizard Zaks is banished! Final Score: ${state.score}`, PLAYFIELD_WIDTH / 2, 76);
  ctx.font = 'bold 10px "Courier New", monospace';
  ctx.fillStyle = C64_PALETTE.CYAN;
  ctx.fillText(`Stars: ${state.collectedStars.size}/${TOTAL_STARS} • Time: ${formatTime(state.elapsedTime)} • SPACE/FIRE to Play Again`, PLAYFIELD_WIDTH / 2, 186);
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  roundRectPath(ctx, x, y, w, h, r);
}
