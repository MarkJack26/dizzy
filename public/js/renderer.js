import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_COLS,
  GRID_ROWS,
  HUD_HEIGHT,
  INVENTORY_SLOTS,
  ITEMS,
  MAX_HEALTH,
  NES_PALETTE,
  PLAYER_H,
  PLAYER_W,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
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

  if (state.status === 'title') {
    renderTitleScreen(ctx, state, timeSec);
    ctx.restore();
    return;
  }

  if (state.status === 'respawn') {
    renderHocusPocus(ctx, state, timeSec);
    renderHud(ctx, state, timeSec);
    ctx.restore();
    return;
  }

  const roomDef = ROOMS[state.currentRoomId];
  const roomState = state.rooms[state.currentRoomId];

  // Playfield clip
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  ctx.clip();

  renderBackdrop(ctx, roomDef, state.retroStyle, timeSec);
  renderDecorations(ctx, roomDef, timeSec);
  renderTiles(ctx, roomDef, roomState, state.retroStyle, timeSec);
  renderZiplines(ctx, roomDef, state);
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
  ctx.restore();

  renderHud(ctx, state, timeSec);

  if (state.status === 'paused') {
    renderOverlay(ctx, 'PAUSED', 'Press P or Resume to continue', '#38bdf8');
  } else if (state.status === 'gameover') {
    renderOverlay(ctx, 'GAME OVER', `Final Score: ${state.score} • Press SPACE / ENTER`, '#fb7185');
  } else if (state.status === 'victory') {
    renderVictoryOverlay(ctx, state, timeSec);
  }

  ctx.restore();
}

function renderTitleScreen(ctx, state, t) {
  // Deep enchanted black/indigo backdrop inspired by 0:00 in the NES video
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  grad.addColorStop(0, state.retroStyle ? '#000000' : '#050816');
  grad.addColorStop(0.6, state.retroStyle ? '#000000' : '#120a2a');
  grad.addColorStop(1, state.retroStyle ? '#000000' : '#071a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Twinkling stars
  for (let i = 0; i < 42; i++) {
    const sx = (i * 97 + 23) % CANVAS_WIDTH;
    const sy = (i * 53 + 17) % (CANVAS_HEIGHT - 80);
    const pulse = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.2 + i));
    ctx.fillStyle = `rgba(255, 255, 220, ${pulse.toFixed(2)})`;
    ctx.fillRect(sx, sy, i % 4 === 0 ? 2 : 1.5, i % 4 === 0 ? 2 : 1.5);
  }

  // Rolling green hills at bottom
  ctx.fillStyle = '#0f5132';
  ctx.beginPath();
  ctx.moveTo(0, CANVAS_HEIGHT);
  ctx.lineTo(0, 305);
  ctx.quadraticCurveTo(130, 272, 260, 302);
  ctx.quadraticCurveTo(390, 326, CANVAS_WIDTH, 290);
  ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.fill();

  // Iconic 3D pink/magenta DIZZY™ logo
  const logoY = 104 + Math.sin(t * 2.4) * 3;
  ctx.textAlign = 'center';
  ctx.font = '900 66px Inter, Arial Black, sans-serif';
  // 3D extrusion layers
  for (let d = 6; d >= 1; d--) {
    ctx.fillStyle = d > 3 ? '#4c0519' : '#9d174d';
    ctx.fillText('DIZZY', CANVAS_WIDTH / 2 + d, logoY + d);
  }
  const logoGrad = ctx.createLinearGradient(0, logoY - 52, 0, logoY + 8);
  logoGrad.addColorStop(0, '#fbcfe8');
  logoGrad.addColorStop(0.5, '#f472b6');
  logoGrad.addColorStop(1, '#db2777');
  ctx.fillStyle = logoGrad;
  ctx.fillText('DIZZY', CANVAS_WIDTH / 2, logoY);
  ctx.strokeStyle = '#fdf2f8';
  ctx.lineWidth = 1.5;
  ctx.strokeText('DIZZY', CANVAS_WIDTH / 2, logoY);

  ctx.font = 'bold 12px Inter, sans-serif';
  ctx.fillStyle = '#fbcfe8';
  ctx.fillText('TM', CANVAS_WIDTH / 2 + 108, logoY - 38);

  ctx.font = '700 13px Inter, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('THE FANTASTIC ADVENTURES • REMASTERED HD', CANVAS_WIDTH / 2, logoY + 26);

  // Animated Dizzy & Daisy hero vignette
  drawEggHero(ctx, CANVAS_WIDTH / 2 - 44, 214 + Math.sin(t * 4) * 3, 1, t, true);
  drawNpcSprite(ctx, 'daisy', CANVAS_WIDTH / 2 + 30, 214, t, false);

  // Prompt panel
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 96, 250, 320, 74, 10);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 13px Inter, sans-serif';
  ctx.fillStyle = Math.sin(t * 5) > 0 ? '#ffffff' : '#7dd3fc';
  ctx.fillText('PRESS SPACE / ENTER OR CLICK TO PLAY', CANVAS_WIDTH / 2, 274);

  ctx.font = '600 10px Inter, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Collect 30 Stars • Solve Yolkfolk Puzzles • Defeat Wizard Zaks', CANVAS_WIDTH / 2, 294);
  ctx.fillStyle = '#facc15';
  ctx.fillText(`HIGH SCORE: ${String(state.highScore).padStart(6, '0')}`, CANVAS_WIDTH / 2, 312);
}

function renderBackdrop(ctx, roomDef, retro, t) {
  const theme = roomDef.theme;
  if (theme === 'day') {
    if (retro) {
      ctx.fillStyle = NES_PALETTE.SKY_CYAN;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
      grad.addColorStop(0, '#22b8f0');
      grad.addColorStop(0.65, '#67d7fb');
      grad.addColorStop(1, '#bae6fd');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    }
    // Soft clouds
    ctx.fillStyle = retro ? '#ffffff' : 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 145 + t * 8) % (PLAYFIELD_WIDTH + 90)) - 45;
      const cy = 24 + (i % 2) * 26;
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.arc(cx + 14, cy - 4, 16, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy, 13, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant emerald hills
    ctx.fillStyle = retro ? '#008800' : 'rgba(22, 163, 74, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, PLAYFIELD_HEIGHT);
    ctx.quadraticCurveTo(120, 175, 250, 210);
    ctx.quadraticCurveTo(380, 170, PLAYFIELD_WIDTH, 215);
    ctx.lineTo(PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    ctx.fill();
  } else if (theme === 'night') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, retro ? NES_PALETTE.SKY_NIGHT : '#050b2c');
    grad.addColorStop(1, retro ? '#000044' : '#13245e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    for (let i = 0; i < 28; i++) {
      const sx = (i * 73 + 11) % PLAYFIELD_WIDTH;
      const sy = (i * 41 + 9) % 180;
      ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#e0f2fe';
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
    // Crescent moon
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(452, 34, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = retro ? NES_PALETTE.SKY_NIGHT : '#08123a';
    ctx.beginPath();
    ctx.arc(458, 30, 12, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme === 'cabin') {
    // Red-brown vertical log cabin walls (from timestamp 21:19)
    ctx.fillStyle = retro ? '#8c3000' : '#6c2410';
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
    ctx.strokeStyle = retro ? '#5c1800' : '#4a1608';
    ctx.lineWidth = 1;
    for (let x = 0; x < PLAYFIELD_WIDTH; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, PLAYFIELD_HEIGHT);
      ctx.stroke();
    }
  } else if (theme === 'mine' || theme === 'grotto') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, theme === 'grotto' ? '#081c2e' : '#0b0a14');
    grad.addColorStop(1, theme === 'grotto' ? '#0d3652' : '#1b1424');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  } else if (theme === 'dusk') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, '#181036');
    grad.addColorStop(1, '#311a54');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  } else if (theme === 'palace') {
    const grad = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_HEIGHT);
    grad.addColorStop(0, '#240b4c');
    grad.addColorStop(0.55, '#6b21a8');
    grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  }
}

function renderDecorations(ctx, roomDef, t) {
  for (const d of roomDef.decorations || []) {
    const x = d.col * TILE_SIZE;
    const y = d.row * TILE_SIZE;
    if (d.type === 'cabin') {
      // Log cabin exterior on right of Village
      const w = d.w * TILE_SIZE;
      const h = d.h * TILE_SIZE;
      ctx.fillStyle = '#9a4414';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#5c2408';
      ctx.strokeRect(x, y, w, h);
      // Orange/tan pitched roof
      ctx.fillStyle = '#ea8c38';
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x + w / 2, y - 22);
      ctx.lineTo(x + w + 6, y);
      ctx.closePath();
      ctx.fill();
      // Barred window
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x + 14, y + 18, 22, 18);
      ctx.strokeStyle = '#f59e0b';
      ctx.strokeRect(x + 14, y + 18, 22, 18);
    } else if (d.type === 'denzil_bed') {
      // Upstairs bed labeled DENZIL with green wavy trim (timestamp 21:19)
      ctx.fillStyle = '#b45309';
      ctx.fillRect(x, y + 4, 82, 28);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x - 2, y - 4, 14, 36);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x + 12, y + 14, 68, 10);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(x + 12, y + 4, 24, 10);
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'left';
      ctx.fillText('DENZIL', x + 20, y + 2);
    } else if (d.type === 'window') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x, y, 28, 30);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, 28, 30);
      ctx.beginPath();
      ctx.moveTo(x + 14, y);
      ctx.lineTo(x + 14, y + 30);
      ctx.moveTo(x, y + 15);
      ctx.lineTo(x + 28, y + 15);
      ctx.stroke();
    } else if (d.type === 'heart_plaque') {
      ctx.fillStyle = '#f472b6';
      ctx.beginPath();
      ctx.arc(x + 5, y + 4, 4, 0, Math.PI * 2);
      ctx.arc(x + 11, y + 4, 4, 0, Math.PI * 2);
      ctx.lineTo(x + 8, y + 13);
      ctx.fill();
    } else if (d.type === 'flowers') {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(x + i * 10 + 3, y + 10, 2, 6);
        ctx.fillStyle = i % 2 === 0 ? '#fb7185' : '#f472b6';
        ctx.beginPath();
        ctx.arc(x + i * 10 + 4, y + 9, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (d.type === 'pirate_ship') {
      // Pirate ship hull & sails
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.moveTo(x, y + 16);
      ctx.lineTo(x + 205, y + 16);
      ctx.lineTo(x + 185, y + 66);
      ctx.lineTo(x + 18, y + 66);
      ctx.closePath();
      ctx.fill();
      // White sail
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.fillRect(x + 84, y - 55, 42, 46);
    } else if (d.type === 'torch') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(x + 6, y + 8, 4, 12);
      ctx.fillStyle = Math.sin(t * 14 + x) > 0 ? '#fb923c' : '#fde047';
      ctx.beginPath();
      ctx.arc(x + 8, y + 6, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.type === 'awning') {
      for (let i = 0; i < d.w; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#f8fafc';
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
        ctx.fillStyle = retro ? NES_PALETTE.TRUNK_BROWN : '#7c3412';
        ctx.fillRect(x + 2, y, TILE_SIZE - 4, TILE_SIZE);
        ctx.fillStyle = '#9a461c';
        ctx.fillRect(x + 4, y, 3, TILE_SIZE);
      } else if (ch === TILE.GROUND) {
        if (zone === 'village' || zone === 'forest' || zone === 'meadow') {
          const isTop = r > 0 && grid[r - 1][c] !== TILE.GROUND;
          ctx.fillStyle = retro ? '#8c3c00' : '#713f12';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          if (isTop) {
            ctx.fillStyle = retro ? NES_PALETTE.FOREST_GREEN : '#16a34a';
            ctx.fillRect(x, y, TILE_SIZE, 5);
            ctx.fillStyle = retro ? NES_PALETTE.LEAF_BRIGHT : '#4ade80';
            ctx.fillRect(x, y, TILE_SIZE, 2);
          }
        } else if (zone === 'cabin') {
          ctx.fillStyle = '#68240b';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = '#3f1305';
          ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        } else if (zone === 'pirate') {
          ctx.fillStyle = c >= 17 ? '#78350f' : '#eab308';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        } else {
          ctx.fillStyle = zone === 'mine' ? '#334155' : '#475569';
          ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
          ctx.strokeStyle = '#1e293b';
          ctx.strokeRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
        }
      } else if (ch === TILE.PLATFORM) {
        // Wooden bridge with red railings on outdoor zones!
        const isWood = zone === 'village' || zone === 'canopy' || zone === 'forest' || zone === 'cabin' || zone === 'pirate' || zone === 'market';
        if (isWood) {
          ctx.fillStyle = '#b45309';
          ctx.fillRect(x, y, TILE_SIZE, 6);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(x, y, TILE_SIZE, 2);
          if (zone === 'village' || zone === 'canopy') {
            ctx.fillStyle = NES_PALETTE.RAIL_RED;
            ctx.fillRect(x + 2, y - 4, 2, 4);
            ctx.fillRect(x, y - 5, TILE_SIZE, 2);
          }
        } else if (zone === 'palace') {
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(x, y, TILE_SIZE, 7);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(x, y + 5, TILE_SIZE, 2);
        } else {
          ctx.fillStyle = '#64748b';
          ctx.fillRect(x, y, TILE_SIZE, 6);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(x, y, TILE_SIZE, 2);
        }
      } else if (ch === TILE.LADDER) {
        ctx.fillStyle = zone === 'village' || zone === 'canopy' ? '#d97706' : '#94a3b8';
        ctx.fillRect(x + 3, y, 2, TILE_SIZE);
        ctx.fillRect(x + 11, y, 2, TILE_SIZE);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(x + 3, y + 3, 10, 2);
        ctx.fillRect(x + 3, y + 11, 10, 2);
      } else if (ch === TILE.WATER) {
        const wave = Math.sin(t * 4 + c * 0.6) * 1.5;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.52)';
        ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
        if (r > 0 && grid[r - 1][c] !== TILE.WATER) {
          ctx.fillStyle = '#7dd3fc';
          ctx.fillRect(x, y + wave, TILE_SIZE, 3);
        }
      } else if (ch === TILE.HAZARD) {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(x + 1, y + TILE_SIZE);
        ctx.lineTo(x + 8, y + 4);
        ctx.lineTo(x + 15, y + TILE_SIZE);
        ctx.fill();
      } else if (ch === TILE.CUSHION) {
        // Red bouncy castle chair cushion
        ctx.fillStyle = '#dc2626';
        roundRect(ctx, x, y + 6, TILE_SIZE, 10, 4);
        ctx.fill();
        ctx.fillStyle = '#facc15';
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
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ex - 4, ey - 4, 8, 8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(sx - 3, sy - 3, 6, 6);
  }
}

function renderDoorsAndInteractables(ctx, roomDef, state, t) {
  for (const door of roomDef.doors || []) {
    const x = door.col * TILE_SIZE;
    const y = door.row * TILE_SIZE - 8;
    ctx.fillStyle = '#451a03';
    roundRect(ctx, x, y, 16, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x + 12, y + 13, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const obj of roomDef.interactables || []) {
    const x = obj.col * TILE_SIZE;
    const y = obj.row * TILE_SIZE;
    const opened = state.solvedPuzzles.has(obj.puzzleId);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x, y + 4, 16, 12);
    ctx.fillStyle = opened ? '#fde047' : '#d97706';
    ctx.fillRect(x, opened ? y : y + 4, 16, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x + 6, y + 8, 4, 4);
  }
}

function renderStars(ctx, roomDef, state, t) {
  for (const star of roomDef.stars || []) {
    if (state.collectedStars.has(star.id)) continue;
    const cx = star.col * TILE_SIZE + 8;
    const cy = star.row * TILE_SIZE + 8 + Math.sin(t * 4 + star.col) * 2;
    drawFivePointStar(ctx, cx, cy, 6.5, 3, '#fde047', '#ffffff');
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
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(x + s * 0.4, y + 3, 3, s - 4);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(x + s * 0.4 + 1.5, y + 3, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'straw') {
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x + 1, y + s * 0.4, s - 2, s * 0.45);
    ctx.strokeStyle = '#ca8a04';
    ctx.strokeRect(x + 1, y + s * 0.4, s - 2, s * 0.45);
  } else if (itemId === 'cymbals') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(x + s * 0.35, y + s * 0.55, s * 0.28, 0, Math.PI * 2);
    ctx.arc(x + s * 0.68, y + s * 0.45, s * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'weedkiller') {
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(x + 3, y + 4, s - 6, s - 5);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x + 5, y + 1, s - 10, 3);
  } else if (itemId === 'ham') {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(x + s * 0.55, y + s * 0.5, s * 0.38, s * 0.26, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(x + 1, y + s * 0.45, 4, 3);
  } else if (itemId === 'gold_coin') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(x + s / 2, y + s / 2, s * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.stroke();
  } else if (itemId === 'plank') {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(x + 1, y + s * 0.35, s - 2, s * 0.35);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(x + 1, y + s * 0.35, s - 2, 2);
  } else if (itemId === 'flippers') {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x + 2, y + 3, 5, s - 5);
    ctx.fillRect(x + 8, y + 3, 5, s - 5);
  } else if (itemId === 'silver_key' || itemId === 'brass_key') {
    ctx.fillStyle = itemId === 'silver_key' ? '#e2e8f0' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(x + 4, y + s / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 7, y + s / 2 - 1, s - 8, 2.5);
    ctx.fillRect(x + s - 4, y + s / 2, 2, 3);
  } else if (itemId === 'bucket') {
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(x + 3, y + 4, s - 6, s - 5);
    ctx.strokeStyle = '#e2e8f0';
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
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x + 2, y - 36, 12, 52);
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(x + 8, y - 30 + Math.sin(t * 6) * 3, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.sprite === 'boar') {
      ctx.fillStyle = '#78350f';
      roundRect(ctx, x - 6, y - 6, 24, 18, 6);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(x - 8, y + 2, 5, 3);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(x - 2, y - 2, 3, 3);
    } else if (b.sprite === 'fire') {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#fde047';
        ctx.beginPath();
        ctx.arc(x + 8, y - i * 11 + Math.sin(t * 14 + i) * 2, 9 - i * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.sprite === 'iron_gate') {
      ctx.fillStyle = '#64748b';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(x + 3 + i * 5, y - 32, 2, 48);
      }
      ctx.fillRect(x, y - 16, 16, 3);
    } else if (b.sprite === 'star_barrier') {
      const pulse = 0.45 + 0.35 * Math.sin(t * 6);
      ctx.fillStyle = `rgba(168, 85, 247, ${pulse.toFixed(2)})`;
      ctx.fillRect(x - 32, y - 16, 96, 32);
      ctx.strokeStyle = '#fde047';
      ctx.strokeRect(x - 32, y - 16, 96, 32);
    } else if (b.sprite === 'moat_gap') {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 8px sans-serif';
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
    drawNpcSprite(ctx, npc.sprite, x, y, t, solved);

    if (npc.id === 'denzil' && !solved) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x - 10, y - 14, 20, 24);
      ctx.strokeRect(x - 10, y - 14, 20, 24);
    }
    if (npc.id === 'daisy') {
      const boss = state.rooms.palace.boss;
      if (!boss || !boss.defeated) {
        ctx.strokeStyle = '#facc15';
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

function drawNpcSprite(ctx, sprite, cx, cy, t, solved) {
  ctx.save();
  ctx.translate(cx, cy);
  // White egg body
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.stroke();

  if (sprite === 'denzil') {
    // Sunglasses & headphones
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-5, -4, 4, 3);
    ctx.fillRect(1, -4, 4, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-8, -5, 2, 6);
    ctx.fillRect(6, -5, 2, 6);
  } else if (sprite === 'dylan') {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-6, -8, 12, 3);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -3, 2, 2);
    ctx.fillRect(1, -3, 2, 2);
  } else if (sprite === 'dozy') {
    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, -6);
    ctx.lineTo(solved ? 2 : 9, -12);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4, -2, 3, 1);
    ctx.fillRect(1, -2, 3, 1);
  } else if (sprite === 'dora' || sprite === 'daisy') {
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(-4, -9, 3, 0, Math.PI * 2);
    ctx.arc(4, -9, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -3, 2, 2);
    ctx.fillRect(1, -3, 2, 2);
  } else if (sprite === 'troll') {
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef3c7';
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
      // Dangling web thread (from timestamp 0:41)
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, e.minRow * TILE_SIZE - 8);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ea580c';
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
      ctx.fillStyle = e.sprite === 'bat' ? '#6366f1' : e.sprite === 'wasp' ? '#facc15' : '#f97316';
      ctx.beginPath();
      ctx.ellipse(cx - 5, cy + flap * 0.3, 5, 3, -0.4, 0, Math.PI * 2);
      ctx.ellipse(cx + 5, cy + flap * 0.3, 5, 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 1.5, cy - 4, 3, 8);
    } else {
      ctx.fillStyle = e.sprite === 'crab' ? '#ef4444' : e.sprite === 'jelly' ? '#38bdf8' : '#a855f7';
      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 3, cy - 2, 2, 2);
      ctx.fillRect(cx + 1, cy - 2, 2, 2);
    }
  }

  const boss = roomState.boss;
  if (boss) {
    for (const prism of boss.prisms) {
      const px = prism.col * TILE_SIZE + 8;
      const py = prism.row * TILE_SIZE + 8;
      ctx.fillStyle = prism.activated ? '#475569' : '#fde047';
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
      ctx.fillStyle = boss.hurtTimer > 0 && Math.floor(t * 20) % 2 === 0 ? '#ffffff' : '#7e22ce';
      ctx.beginPath();
      ctx.moveTo(bx, by - 14);
      ctx.lineTo(bx + 10, by + 12);
      ctx.lineTo(bx - 10, by + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bx - 4, by - 4, 3, 3);
      ctx.fillRect(bx + 2, by - 4, 3, 3);
    }
  }

  for (const proj of state.projectiles) {
    ctx.fillStyle = '#fde047';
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
  drawEggHero(ctx, 0, 0, p.facing, t, Math.abs(p.vx) > 5);
  ctx.restore();
}

function drawEggHero(ctx, cx, cy, facing, t, moving) {
  ctx.save();
  ctx.translate(cx, cy);
  const step = moving ? Math.sin(t * 18) * 2.5 : 0;

  // Pink/magenta boots
  ctx.fillStyle = '#ec4899';
  ctx.fillRect(-5, 5 + step, 4, 4);
  ctx.fillRect(1, 5 - step, 4, 4);

  // Glossy white egg body
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, -1, 6.5, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Pink/magenta gloves
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.arc(-6.5, 1 - step * 0.5, 2.3, 0, Math.PI * 2);
  ctx.arc(6.5, 1 + step * 0.5, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes & smile
  const eyeShift = facing * 1.4;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-2.5 + eyeShift, -4, 2, 3);
  ctx.fillRect(1.5 + eyeShift, -4, 2, 3);
  ctx.beginPath();
  ctx.arc(eyeShift, 1, 2.5, 0.1, Math.PI - 0.1);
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
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.5;
  roundRect(ctx, 24, 10, PLAYFIELD_WIDTH - 48, 38, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = 'bold 9.5px Inter, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(state.dialogue.speaker, 34, 24);

  ctx.font = '500 9px Inter, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(state.dialogue.text.slice(0, 82), 34, 38);
  ctx.restore();
}

function renderHocusPocus(ctx, state, t) {
  // Inspired directly by 1:21:42 in the NES video
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  // Parchment scroll on left
  ctx.fillStyle = '#fef3c7';
  roundRect(ctx, 32, 20, 210, 155, 8);
  ctx.fill();
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Stork carrying bundle
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(115, 52, 16, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.fillRect(130, 48, 16, 3);
  ctx.fillStyle = '#f472b6';
  ctx.beginPath();
  ctx.arc(144, 62, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = 'italic 700 13px Georgia, serif';
  ctx.fillStyle = '#451a03';
  const lines = ['Hocus pocus', 'Busy wizzy', 'Conjure up', 'Another dizzy'];
  lines.forEach((line, i) => ctx.fillText(line, 137, 94 + i * 20));

  // Framed Hourglass on right
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.strokeRect(320, 32, 110, 130);
  ctx.fillStyle = '#facc15';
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

  // Bottom blue sky & green grass strip with twin Dizzy sprites
  ctx.fillStyle = NES_PALETTE.SKY_CYAN;
  ctx.fillRect(0, 198, PLAYFIELD_WIDTH, 42);
  ctx.fillStyle = NES_PALETTE.FOREST_GREEN;
  ctx.fillRect(0, 236, PLAYFIELD_WIDTH, 20);
  drawEggHero(ctx, 215, 226, 1, t, false);
  drawEggHero(ctx, 295, 226, -1, t, false);
}

function renderHud(ctx, state, t) {
  const y0 = PLAYFIELD_HEIGHT;
  // Lush NES green foliage + bark HUD frame
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, y0, CANVAS_WIDTH, HUD_HEIGHT);
  ctx.fillStyle = '#7c2d12';
  ctx.fillRect(4, y0 + 4, CANVAS_WIDTH - 8, HUD_HEIGHT - 8);

  // Leaf border accents
  ctx.fillStyle = '#22c55e';
  for (let x = 6; x < CANVAS_WIDTH - 10; x += 16) {
    ctx.beginPath();
    ctx.arc(x + 4, y0 + 4, 4, 0, Math.PI * 2);
    ctx.arc(x + 4, CANVAS_HEIGHT - 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left peach/tan panel: SCORE & STARS
  ctx.fillStyle = NES_PALETTE.HUD_TAN;
  roundRect(ctx, 14, y0 + 12, 144, 88, 6);
  ctx.fill();
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '900 11px monospace';
  ctx.fillStyle = '#7c2d12';
  ctx.fillText('SCORE', 24, y0 + 28);
  ctx.font = '900 16px monospace';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(String(state.score).padStart(6, '0'), 24, y0 + 46);

  ctx.font = '900 11px monospace';
  ctx.fillStyle = '#7c2d12';
  ctx.fillText(`STARS ${state.collectedStars.size}/${TOTAL_STARS}`, 24, y0 + 68);
  drawFivePointStar(ctx, 134, y0 + 64, 7, 3, '#facc15', '#b45309');

  ctx.font = 'bold 7.5px Inter, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(ROOMS[state.currentRoomId].name, 24, y0 + 88, 126);

  // Center black box: DAMAGE + 3 INVENTORY SLOTS
  ctx.fillStyle = '#020617';
  roundRect(ctx, 166, y0 + 12, 180, 88, 6);
  ctx.fill();
  ctx.strokeStyle = '#22c55e';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = 'bold 9.5px monospace';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('HEALTH / DAMAGE', 256, y0 + 26);

  // Health bar
  ctx.fillStyle = '#334155';
  ctx.fillRect(182, y0 + 31, 148, 8);
  const pct = Math.max(0, state.health / MAX_HEALTH);
  ctx.fillStyle = pct > 0.4 ? '#22c55e' : '#ef4444';
  ctx.fillRect(182, y0 + 31, 148 * pct, 8);

  // 3 Inventory slots
  for (let i = 0; i < INVENTORY_SLOTS; i++) {
    const sx = 186 + i * 48;
    const sy = y0 + 47;
    const active = i === state.selectedSlot;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx, sy, 36, 34);
    ctx.strokeStyle = active ? '#fde047' : '#475569';
    ctx.lineWidth = active ? 2 : 1;
    ctx.strokeRect(sx, sy, 36, 34);

    const itemId = state.inventory[i];
    if (itemId) {
      drawItemIcon(ctx, itemId, sx + 7, sy + 6, 22);
    }
  }
  const activeId = state.inventory[state.selectedSlot];
  ctx.font = 'bold 8.5px Inter, sans-serif';
  ctx.fillStyle = activeId ? '#fde047' : '#94a3b8';
  ctx.fillText(activeId ? ITEMS[activeId].name : 'Empty Inventory (E: Act / X: Drop)', 256, y0 + 93);

  // Right peach/tan panel: LIVES & TIME
  ctx.fillStyle = NES_PALETTE.HUD_TAN;
  roundRect(ctx, 354, y0 + 12, 144, 88, 6);
  ctx.fill();
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '900 11px monospace';
  ctx.fillStyle = '#7c2d12';
  ctx.fillText(state.practiceMode ? 'PRACTICE' : 'LIVES', 364, y0 + 28);

  if (state.practiceMode) {
    ctx.font = '900 18px monospace';
    ctx.fillStyle = '#0284c7';
    ctx.fillText('∞', 366, y0 + 50);
  } else {
    for (let i = 0; i < Math.min(state.lives, 5); i++) {
      drawEggHero(ctx, 374 + i * 22, y0 + 44, 1, t, false);
    }
  }

  ctx.font = '900 11px monospace';
  ctx.fillStyle = '#7c2d12';
  ctx.fillText(`TIME ${formatTime(state.elapsedTime)}`, 364, y0 + 74);
  ctx.font = 'bold 8.5px Inter, sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText(`Rooms: ${state.visitedRooms.size}/12`, 364, y0 + 89);
}

function renderOverlay(ctx, title, subtitle, accent) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, 96, 80, 320, 96, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '900 26px Inter, sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(title, PLAYFIELD_WIDTH / 2, 120);
  ctx.font = '600 11px Inter, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(subtitle, PLAYFIELD_WIDTH / 2, 150);
}

function renderVictoryOverlay(ctx, state, t) {
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.fillRect(0, 0, PLAYFIELD_WIDTH, PLAYFIELD_HEIGHT);
  drawEggHero(ctx, 216, 118 + Math.sin(t * 5) * 4, 1, t, true);
  drawNpcSprite(ctx, 'daisy', 296, 118, t, true);

  ctx.textAlign = 'center';
  ctx.font = '900 24px Inter, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('DAISY RESCUED!', PLAYFIELD_WIDTH / 2, 54);
  ctx.font = '700 12px Inter, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`Wizard Zaks is banished! Final Score: ${state.score}`, PLAYFIELD_WIDTH / 2, 76);
  ctx.font = '600 11px Inter, sans-serif';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`Stars: ${state.collectedStars.size}/${TOTAL_STARS} • Time: ${formatTime(state.elapsedTime)} • Press SPACE to Play Again`, PLAYFIELD_WIDTH / 2, 186);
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
