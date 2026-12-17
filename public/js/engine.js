import {
  BOSS_HIT_POINTS,
  BOUNCE_VY,
  COYOTE_TIME,
  GRAVITY,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_LIVES,
  INVENTORY_SLOTS,
  ITEMS,
  JUMP_BUFFER_TIME,
  JUMP_VY,
  MAX_FALL_SPEED,
  MAX_HEALTH,
  MAX_SWIM_FALL,
  MOVE_SPEED,
  PLAYER_H,
  PLAYER_W,
  PLAYFIELD_HEIGHT,
  PLAYFIELD_WIDTH,
  PUZZLE_POINTS,
  STAR_POINTS,
  SWIM_GRAVITY,
  SWIM_SPEED,
  SWIM_VY,
  TILE,
  TILE_SIZE,
  TOTAL_STARS,
  VICTORY_LIFE_BONUS,
  ZIPLINE_SPEED,
} from './constants.js';
import { ROOM_ORDER, ROOMS } from './world.js';

function cloneRoomState(roomDef) {
  return {
    id: roomDef.id,
    grid: roomDef.grid.map((row) => row.split('')),
    enemies: (roomDef.enemies || []).map((e) => ({
      ...e,
      x: e.col * TILE_SIZE,
      y: e.row * TILE_SIZE,
      baseX: e.col * TILE_SIZE,
      baseY: e.row * TILE_SIZE,
    })),
    boss: roomDef.boss
      ? {
          ...roomDef.boss,
          x: roomDef.boss.col * TILE_SIZE,
          y: roomDef.boss.row * TILE_SIZE,
          dir: 1,
          attackTimer: 1.4,
          hurtTimer: 0,
          defeated: false,
          prisms: roomDef.boss.prisms.map((p) => ({ ...p, activated: false })),
        }
      : null,
  };
}

function buildInitialWorldItems() {
  const worldItems = [];
  for (const roomId of ROOM_ORDER) {
    const room = ROOMS[roomId];
    for (const item of room.items || []) {
      worldItems.push({
        id: item.id,
        roomId,
        x: item.col * TILE_SIZE + 2,
        y: item.row * TILE_SIZE + 2,
      });
    }
  }
  return worldItems;
}

export function createGameState({
  highScore = 0,
  status = 'title',
  modernFeel = true,
  practiceMode = false,
  retroStyle = true,
} = {}) {
  const roomStates = {};
  for (const roomId of ROOM_ORDER) {
    roomStates[roomId] = cloneRoomState(ROOMS[roomId]);
  }

  return {
    status, // 'title' | 'playing' | 'paused' | 'respawn' | 'gameover' | 'victory'
    modernFeel,
    practiceMode,
    retroStyle,
    score: 0,
    highScore,
    lives: INITIAL_LIVES,
    health: MAX_HEALTH,
    elapsedTime: 0,
    currentRoomId: 'village',
    visitedRooms: new Set(['village']),
    rooms: roomStates,
    worldItems: buildInitialWorldItems(),
    inventory: [],
    selectedSlot: 0,
    collectedStars: new Set(),
    solvedPuzzles: new Set(),
    partialPuzzles: {}, // e.g. thaw_denzil: ['straw']
    projectiles: [],
    dialogue: null, // { speaker, text, timer }
    hocusPocusTimer: 0,
    zipline: null,
    player: {
      x: 7 * TILE_SIZE,
      y: 13 * TILE_SIZE - PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      onLadder: false,
      inWater: false,
      rollAngle: 0,
      animTime: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      invulnTimer: 0,
      safeSpawn: { roomId: 'village', x: 7 * TILE_SIZE, y: 13 * TILE_SIZE - PLAYER_H },
    },
    prevAction: false,
    prevDrop: false,
    prevCycle: false,
    prevJump: false,
    prevExplicitJump: false,
    events: [],
  };
}

export function startGame(state, { practiceMode = state.practiceMode } = {}) {
  const fresh = createGameState({
    highScore: state.highScore,
    status: 'playing',
    modernFeel: state.modernFeel,
    practiceMode,
    retroStyle: state.retroStyle,
  });
  Object.assign(state, fresh);
  setDialogue(state, 'Dylan', "Find all 30 Stars, thaw Denzil in his cabin, and save Daisy from Zaks!", 4.5);
  state.events.push({ type: 'start' });
}

export function setDialogue(state, speaker, text, timer = 4.0) {
  state.dialogue = { speaker, text, timer };
}

export function getRoomGrid(state, roomId = state.currentRoomId) {
  return state.rooms[roomId].grid;
}

export function getTileAt(grid, col, row) {
  if (col < 0 || col >= GRID_COLS) return TILE.EMPTY;
  if (row < 0 || row >= GRID_ROWS) return TILE.EMPTY;
  return grid[row][col];
}

function isSolidTile(ch) {
  return ch === TILE.GROUND || ch === TILE.BARRIER;
}

function findOverlappingLadderCol(grid, p, includeBelow = false) {
  const centerCol = Math.floor((p.x + PLAYER_W / 2) / TILE_SIZE);
  const leftCol = Math.floor((p.x + 1) / TILE_SIZE);
  const rightCol = Math.floor((p.x + PLAYER_W - 1) / TILE_SIZE);
  const cols = [centerCol];
  if (leftCol !== centerCol) cols.push(leftCol);
  if (rightCol !== centerCol && rightCol !== leftCol) cols.push(rightCol);

  const midRow = Math.floor((p.y + PLAYER_H / 2) / TILE_SIZE);
  const footRow = Math.floor((p.y + PLAYER_H - 1) / TILE_SIZE);
  const rows = [midRow, footRow];
  if (includeBelow) {
    const belowRow = Math.floor((p.y + PLAYER_H + 2) / TILE_SIZE);
    if (!rows.includes(belowRow)) rows.push(belowRow);
  }

  for (const col of cols) {
    for (const row of rows) {
      if (getTileAt(grid, col, row) === TILE.LADDER) {
        return col;
      }
    }
  }
  return -1;
}

function isOneWayTile(ch) {
  return ch === TILE.PLATFORM || ch === TILE.CUSHION;
}

function overlapsRect(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function hasItem(state, itemId) {
  return state.inventory.includes(itemId);
}

function removeItemFromInventory(state, itemId) {
  const idx = state.inventory.indexOf(itemId);
  if (idx !== -1) {
    state.inventory.splice(idx, 1);
    if (state.selectedSlot >= state.inventory.length) {
      state.selectedSlot = Math.max(0, state.inventory.length - 1);
    }
    return true;
  }
  return false;
}

function giveItemToPlayer(state, itemId, roomId, dropX, dropY) {
  if (state.inventory.length < INVENTORY_SLOTS) {
    state.inventory.push(itemId);
    state.selectedSlot = state.inventory.length - 1;
  } else {
    // Swap with selected slot and place displaced item safely on the ground
    const displaced = state.inventory[state.selectedSlot];
    state.inventory[state.selectedSlot] = itemId;
    state.worldItems.push({ id: displaced, roomId, x: dropX, y: dropY });
  }
}

function clearBarrier(state, roomId, barrier) {
  state.solvedPuzzles.add(barrier.puzzleId);
  const grid = state.rooms[roomId].grid;
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (grid[r][c] === TILE.BARRIER && Math.abs(c - barrier.col) <= 3 && Math.abs(r - barrier.row) <= 3) {
        grid[r][c] = TILE.EMPTY;
      }
    }
  }
  if (barrier.floorRowsOnSolve) {
    for (const cell of barrier.floorRowsOnSolve) {
      grid[cell.row][cell.col] = TILE.PLATFORM;
    }
  }
}

function addScore(state, pts) {
  state.score += pts;
  if (state.score > state.highScore) {
    state.highScore = state.score;
  }
}

export function enterRoom(state, targetRoomId, spawnCol, spawnRow) {
  state.currentRoomId = targetRoomId;
  state.visitedRooms.add(targetRoomId);
  state.projectiles.length = 0;
  state.zipline = null;
  const x = spawnCol * TILE_SIZE + 2;
  const y = spawnRow * TILE_SIZE + (TILE_SIZE - PLAYER_H);
  state.player.x = Math.max(2, Math.min(PLAYFIELD_WIDTH - PLAYER_W - 2, x));
  state.player.y = Math.max(2, Math.min(PLAYFIELD_HEIGHT - PLAYER_H - 2, y));
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.safeSpawn = { roomId: targetRoomId, x: state.player.x, y: state.player.y };
  state.events.push({ type: 'room', roomId: targetRoomId });
}

export function hurtPlayer(state, amount = 22, knockVy = -140) {
  const p = state.player;
  if (p.invulnTimer > 0 || state.status !== 'playing') return;

  state.health = Math.max(0, state.health - amount);
  p.invulnTimer = 1.15;
  p.vy = knockVy;
  state.events.push({ type: 'hurt', x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H / 2 });

  if (state.health <= 0) {
    if (state.practiceMode) {
      state.health = MAX_HEALTH;
      p.x = p.safeSpawn.x;
      p.y = p.safeSpawn.y;
      p.vx = 0;
      p.vy = 0;
      setDialogue(state, 'Practice Mode', 'No lives lost! Respawned at room entrance.', 2.5);
      return;
    }

    state.lives -= 1;
    if (state.lives > 0) {
      state.status = 'respawn';
      state.hocusPocusTimer = 2.6;
      state.events.push({ type: 'hocuspocus' });
    } else {
      state.status = 'gameover';
      state.events.push({ type: 'gameover' });
    }
  }
}

export function interact(state) {
  if (state.status !== 'playing') return false;
  const roomDef = ROOMS[state.currentRoomId];
  const p = state.player;
  const pcx = p.x + PLAYER_W / 2;
  const pcy = p.y + PLAYER_H / 2;

  // 1. Check doors
  for (const door of roomDef.doors || []) {
    const dx = door.col * TILE_SIZE + TILE_SIZE / 2;
    const dy = door.row * TILE_SIZE + TILE_SIZE / 2;
    if (Math.abs(pcx - dx) <= 22 && Math.abs(pcy - dy) <= 24) {
      enterRoom(state, door.target, door.spawn.col, door.spawn.row);
      state.events.push({ type: 'door' });
      return true;
    }
  }

  // 2. Check zipline start
  for (const zip of roomDef.ziplines || []) {
    const sx = zip.startCol * TILE_SIZE + 8;
    const sy = zip.startRow * TILE_SIZE + 8;
    if (Math.abs(pcx - sx) <= 22 && Math.abs(pcy - sy) <= 24) {
      state.zipline = {
        ...zip,
        progress: 0,
      };
      state.events.push({ type: 'pickup' });
      return true;
    }
  }

  // 3. Check boss Sun Prisms & Daisy in Palace
  if (state.currentRoomId === 'palace') {
    const boss = state.rooms.palace.boss;
    if (boss && !boss.defeated) {
      for (const prism of boss.prisms) {
        if (prism.activated) continue;
        const px = prism.col * TILE_SIZE + 8;
        const py = prism.row * TILE_SIZE + 8;
        if (Math.abs(pcx - px) <= 24 && Math.abs(pcy - py) <= 24) {
          return activatePrism(state, prism);
        }
      }
    }
  }

  // 4. Check barriers (Weed, Boar, Moat, Fire, Iron Gate, Star Barrier)
  for (const barrier of roomDef.barriers || []) {
    if (state.solvedPuzzles.has(barrier.puzzleId)) continue;
    const bx = barrier.col * TILE_SIZE + 8;
    const by = barrier.row * TILE_SIZE + 8;
    if (Math.abs(pcx - bx) <= 36 && Math.abs(pcy - by) <= 40) {
      if (barrier.requiresStars) {
        if (state.collectedStars.size >= barrier.requiresStars || state.practiceMode) {
          clearBarrier(state, state.currentRoomId, barrier);
          addScore(state, PUZZLE_POINTS);
          setDialogue(state, 'Starlight', 'All 30 Stars shine together — Zaks’ Magic Barrier shatters!', 3.8);
          state.events.push({ type: 'puzzle', x: bx, y: by });
          return true;
        }
        setDialogue(state, 'Magic Barrier', `Collected ${state.collectedStars.size}/${barrier.requiresStars} Stars. ${barrier.hint}`, 3.5);
        return true;
      }

      if (barrier.requires && barrier.requires.every((req) => hasItem(state, req))) {
        barrier.requires.forEach((req) => removeItemFromInventory(state, req));
        clearBarrier(state, state.currentRoomId, barrier);
        addScore(state, PUZZLE_POINTS);
        setDialogue(state, 'Puzzle Solved!', `Used ${barrier.requires.map((id) => ITEMS[id].name).join(' + ')}! Path opened!`, 3.4);
        state.events.push({ type: 'puzzle', x: bx, y: by });
        return true;
      }
      setDialogue(state, 'Blocked!', barrier.hint, 3.6);
      return true;
    }
  }

  // 5. Check interactables (e.g., Pirate Chest)
  for (const obj of roomDef.interactables || []) {
    const ox = obj.col * TILE_SIZE + 8;
    const oy = obj.row * TILE_SIZE + 8;
    if (Math.abs(pcx - ox) <= 26 && Math.abs(pcy - oy) <= 26) {
      if (state.solvedPuzzles.has(obj.puzzleId)) {
        setDialogue(state, 'Treasure Chest', obj.doneHint, 2.8);
        return true;
      }
      if (obj.requires.every((req) => hasItem(state, req))) {
        obj.requires.forEach((req) => removeItemFromInventory(state, req));
        state.solvedPuzzles.add(obj.puzzleId);
        addScore(state, PUZZLE_POINTS);
        if (obj.reward) {
          giveItemToPlayer(state, obj.reward, state.currentRoomId, p.x, p.y);
          setDialogue(state, 'Treasure Found!', `Unlocked chest and got ${ITEMS[obj.reward].name}!`, 3.6);
        }
        state.events.push({ type: 'puzzle', x: ox, y: oy });
        return true;
      }
      setDialogue(state, 'Locked Chest', obj.hint, 3.5);
      return true;
    }
  }

  // 6. Check NPCs (Denzil, Dozy, Troll, Dylan, Dora, Daisy)
  for (const npc of roomDef.npcs || []) {
    const nx = npc.col * TILE_SIZE + 8;
    const ny = npc.row * TILE_SIZE + 8;
    if (Math.abs(pcx - nx) <= 28 && Math.abs(pcy - ny) <= 28) {
      if (npc.id === 'daisy') {
        const boss = state.rooms.palace.boss;
        if (boss && boss.defeated) {
          triggerVictory(state);
        } else {
          setDialogue(state, npc.name, npc.dialoguePending, 3.8);
        }
        return true;
      }

      if (npc.puzzleId) {
        if (state.solvedPuzzles.has(npc.puzzleId)) {
          setDialogue(state, npc.name, npc.dialogueDone, 3.5);
          return true;
        }
        const delivered = state.partialPuzzles[npc.puzzleId] || [];
        let addedNow = false;
        for (const req of npc.requires) {
          if (!delivered.includes(req) && hasItem(state, req)) {
            removeItemFromInventory(state, req);
            delivered.push(req);
            addedNow = true;
          }
        }
        state.partialPuzzles[npc.puzzleId] = delivered;

        if (npc.requires.every((req) => delivered.includes(req))) {
          state.solvedPuzzles.add(npc.puzzleId);
          addScore(state, PUZZLE_POINTS);
          if (npc.reward) {
            giveItemToPlayer(state, npc.reward, state.currentRoomId, p.x, p.y);
          }
          setDialogue(state, npc.name, npc.dialogueDone, 4.2);
          state.events.push({ type: 'puzzle', x: nx, y: ny });
          return true;
        }
        if (addedNow && npc.dialoguePartial) {
          setDialogue(state, npc.name, npc.dialoguePartial, 3.8);
          state.events.push({ type: 'pickup' });
          return true;
        }
        setDialogue(state, npc.name, npc.dialoguePending, 3.8);
        return true;
      }

      setDialogue(state, npc.name, npc.dialogue, 4.2);
      return true;
    }
  }

  // 7. Pick up / swap ground item
  for (let i = 0; i < state.worldItems.length; i++) {
    const item = state.worldItems[i];
    if (item.roomId !== state.currentRoomId) continue;
    if (Math.abs(pcx - (item.x + 6)) <= 20 && Math.abs(pcy - (item.y + 6)) <= 22) {
      state.worldItems.splice(i, 1);
      giveItemToPlayer(state, item.id, state.currentRoomId, item.x, item.y);
      const info = ITEMS[item.id];
      setDialogue(state, `Picked up ${info.name}`, info.desc, 2.8);
      state.events.push({ type: 'pickup', x: item.x + 6, y: item.y + 6 });
      return true;
    }
  }

  return false;
}

export function dropSelectedItem(state) {
  if (state.status !== 'playing' || state.inventory.length === 0) return false;
  const idx = Math.min(state.selectedSlot, state.inventory.length - 1);
  const [itemId] = state.inventory.splice(idx, 1);
  state.selectedSlot = Math.max(0, state.inventory.length - 1);
  state.worldItems.push({
    id: itemId,
    roomId: state.currentRoomId,
    x: state.player.x,
    y: state.player.y + PLAYER_H - 12,
  });
  setDialogue(state, 'Dropped Item', `Placed ${ITEMS[itemId].name} safely here.`, 2.0);
  state.events.push({ type: 'pickup' });
  return true;
}

export function cycleInventorySlot(state) {
  if (state.inventory.length <= 1) return;
  state.selectedSlot = (state.selectedSlot + 1) % state.inventory.length;
}

function activatePrism(state, prism) {
  const boss = state.rooms.palace.boss;
  if (!boss || boss.defeated || prism.activated) return false;
  prism.activated = true;
  boss.hp = Math.max(0, boss.hp - 1);
  boss.hurtTimer = 0.8;
  addScore(state, BOSS_HIT_POINTS);
  state.events.push({ type: 'puzzle', x: boss.x + 12, y: boss.y + 12 });

  if (boss.hp <= 0) {
    boss.defeated = true;
    state.projectiles.length = 0;
    setDialogue(state, 'Zaks Banished!', 'Wizard Zaks vanishes in a flash of starlight! Go rescue Daisy!', 4.5);
  } else {
    setDialogue(state, 'Sun Prism!', `Golden beam strikes Zaks! (${boss.hp} hit${boss.hp > 1 ? 's' : ''} remaining!)`, 3.0);
  }
  return true;
}

function triggerVictory(state) {
  addScore(state, state.lives * VICTORY_LIFE_BONUS);
  state.status = 'victory';
  state.events.push({ type: 'victory' });
}

function updateEnemiesAndBoss(state, dt) {
  const roomState = state.rooms[state.currentRoomId];
  const p = state.player;

  for (const e of roomState.enemies) {
    if (e.type === 'horizontal') {
      e.x += e.dir * e.speed * dt;
      const minX = e.minCol * TILE_SIZE;
      const maxX = e.maxCol * TILE_SIZE;
      if (e.x <= minX) {
        e.x = minX;
        e.dir = 1;
      } else if (e.x >= maxX) {
        e.x = maxX;
        e.dir = -1;
      }
    } else if (e.type === 'vertical') {
      e.y += e.dir * e.speed * dt;
      const minY = e.minRow * TILE_SIZE;
      const maxY = e.maxRow * TILE_SIZE;
      if (e.y <= minY) {
        e.y = minY;
        e.dir = 1;
      } else if (e.y >= maxY) {
        e.y = maxY;
        e.dir = -1;
      }
    }

    if (overlapsRect(p.x + 2, p.y + 2, PLAYER_W - 4, PLAYER_H - 4, e.x + 2, e.y + 2, 14, 14)) {
      hurtPlayer(state, 22);
    }
  }

  // Boss Zaks in Palace
  const boss = roomState.boss;
  if (boss && !boss.defeated) {
    if (boss.hurtTimer > 0) boss.hurtTimer = Math.max(0, boss.hurtTimer - dt);
    boss.x += boss.dir * boss.speed * dt;
    if (boss.x <= boss.minCol * TILE_SIZE) {
      boss.x = boss.minCol * TILE_SIZE;
      boss.dir = 1;
    } else if (boss.x >= boss.maxCol * TILE_SIZE) {
      boss.x = boss.maxCol * TILE_SIZE;
      boss.dir = -1;
    }

    boss.attackTimer -= dt;
    if (boss.attackTimer <= 0) {
      boss.attackTimer = 1.65;
      const dx = p.x + PLAYER_W / 2 - (boss.x + 12);
      const dy = p.y + PLAYER_H / 2 - (boss.y + 12);
      const len = Math.hypot(dx, dy) || 1;
      state.projectiles.push({
        x: boss.x + 10,
        y: boss.y + 16,
        vx: (dx / len) * 95,
        vy: (dy / len) * 95,
        life: 3.5,
      });
    }

    // Touching prism also activates it for crisp action feel
    for (const prism of boss.prisms) {
      if (!prism.activated && overlapsRect(p.x, p.y, PLAYER_W, PLAYER_H, prism.col * TILE_SIZE, prism.row * TILE_SIZE, 16, 16)) {
        activatePrism(state, prism);
      }
    }

    if (overlapsRect(p.x + 2, p.y + 2, PLAYER_W - 4, PLAYER_H - 4, boss.x + 2, boss.y + 2, 20, 22)) {
      hurtPlayer(state, 25);
    }
  }

  // Daisy victory touch check when boss defeated
  if (state.currentRoomId === 'palace' && boss && boss.defeated) {
    const daisy = ROOMS.palace.npcs[0];
    if (overlapsRect(p.x, p.y, PLAYER_W, PLAYER_H, daisy.col * TILE_SIZE - 4, daisy.row * TILE_SIZE - 4, 24, 24)) {
      triggerVictory(state);
    }
  }

  // Update boss projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const proj = state.projectiles[i];
    proj.life -= dt;
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    if (proj.life <= 0 || proj.x < 0 || proj.x > PLAYFIELD_WIDTH || proj.y < 0 || proj.y > PLAYFIELD_HEIGHT) {
      state.projectiles.splice(i, 1);
      continue;
    }
    if (overlapsRect(p.x + 2, p.y + 2, PLAYER_W - 4, PLAYER_H - 4, proj.x - 4, proj.y - 4, 8, 8)) {
      state.projectiles.splice(i, 1);
      hurtPlayer(state, 20);
    }
  }
}

export function stepGame(state, input, dt) {
  state.events.length = 0;

  if (state.status === 'respawn') {
    state.hocusPocusTimer -= dt;
    if (state.hocusPocusTimer <= 0) {
      state.status = 'playing';
      state.health = MAX_HEALTH;
      state.player.x = state.player.safeSpawn.x;
      state.player.y = state.player.safeSpawn.y;
      state.player.vx = 0;
      state.player.vy = 0;
      state.player.invulnTimer = 1.5;
    }
    return;
  }

  if (state.status !== 'playing') return;

  state.elapsedTime += dt;
  const p = state.player;
  p.animTime += dt;
  if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

  if (state.dialogue) {
    state.dialogue.timer -= dt;
    if (state.dialogue.timer <= 0) {
      state.dialogue = null;
    }
  }

  const roomDef = ROOMS[state.currentRoomId];
  const grid = getRoomGrid(state);

  // Check ladder & water overlap before jump handling so ArrowUp climbs instead of jumping
  const wasOnLadder = p.onLadder;
  const ladderCol = findOverlappingLadderCol(grid, p, Boolean(input.down));
  const onLadderTile = ladderCol !== -1;

  if (onLadderTile && (input.up || input.down)) {
    p.onLadder = true;
    p.rollAngle = 0;
  } else if (!onLadderTile) {
    p.onLadder = false;
  }

  const jumpPressed = Boolean(input.jump || (input.up && !onLadderTile && !p.onLadder));
  const jumpJustPressed = jumpPressed && !state.prevJump;
  state.prevJump = jumpPressed;

  const explicitJumpJustPressed = Boolean(input.jump) && !state.prevExplicitJump;
  state.prevExplicitJump = Boolean(input.jump);

  const actionJustPressed = Boolean(input.action) && !state.prevAction;
  state.prevAction = Boolean(input.action);

  const dropJustPressed = Boolean(input.drop) && !state.prevDrop;
  state.prevDrop = Boolean(input.drop);

  const cycleJustPressed = Boolean(input.cycle) && !state.prevCycle;
  state.prevCycle = Boolean(input.cycle);

  if (cycleJustPressed) cycleInventorySlot(state);
  if (dropJustPressed) dropSelectedItem(state);
  if (actionJustPressed) interact(state);

  // Auto-open Starlight Barrier in Tower when 30 stars collected (or Practice Mode)
  if (state.currentRoomId === 'tower') {
    const starBarrier = (roomDef.barriers || []).find((b) => b.id === 'star_barrier');
    if (
      starBarrier &&
      !state.solvedPuzzles.has(starBarrier.puzzleId) &&
      (state.collectedStars.size >= starBarrier.requiresStars || state.practiceMode)
    ) {
      const bx = starBarrier.col * TILE_SIZE + 8;
      const by = starBarrier.row * TILE_SIZE + 8;
      if (Math.abs(p.x + PLAYER_W / 2 - bx) <= 44 && Math.abs(p.y + PLAYER_H / 2 - by) <= 48) {
        clearBarrier(state, 'tower', starBarrier);
        addScore(state, PUZZLE_POINTS);
        setDialogue(state, 'Starlight', 'All 30 Stars shine together — Zaks’ Magic Barrier shatters!', 3.8);
        state.events.push({ type: 'puzzle', x: bx, y: by });
      }
    }
  }

  // Zipline override
  if (state.zipline) {
    const z = state.zipline;
    const sx = z.startCol * TILE_SIZE + 2;
    const sy = z.startRow * TILE_SIZE;
    const ex = z.endCol * TILE_SIZE + 2;
    const ey = z.endRow * TILE_SIZE;
    const totalDist = Math.hypot(ex - sx, ey - sy) || 1;
    z.progress += (ZIPLINE_SPEED * dt) / totalDist;
    if (z.progress >= 1) {
      p.x = ex;
      p.y = ey;
      p.vx = 0;
      p.vy = 0;
      state.zipline = null;
    } else {
      p.x = sx + (ex - sx) * z.progress;
      p.y = sy + (ey - sy) * z.progress;
      p.rollAngle = 0;
    }
    collectNearbyStars(state);
    updateEnemiesAndBoss(state, dt);
    return;
  }

  // Check water overlap
  const centerCol = Math.floor((p.x + PLAYER_W / 2) / TILE_SIZE);
  const footRow = Math.floor((p.y + PLAYER_H - 2) / TILE_SIZE);
  const midRow = Math.floor((p.y + PLAYER_H / 2) / TILE_SIZE);

  const tileAtCenter = getTileAt(grid, centerCol, midRow);
  const tileAtFeet = getTileAt(grid, centerCol, footRow);
  const touchingWater = tileAtCenter === TILE.WATER || tileAtFeet === TILE.WATER;

  if (touchingWater) {
    if (!hasItem(state, 'flippers')) {
      p.inWater = false;
      hurtPlayer(state, 18, -240);
      setDialogue(state, 'Deep Water!', "Brrr! Too deep to swim! Get Denzil's Flippers first!", 3.0);
    } else {
      if (!p.inWater) {
        state.events.push({ type: 'splash', x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H });
      }
      p.inWater = true;
      p.onLadder = false;
    }
  } else {
    p.inWater = false;
  }

  // Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) {
    p.facing = moveDir;
  }
  const hSpeed = p.inWater ? SWIM_SPEED : p.onLadder && (input.up || input.down) ? 52 : MOVE_SPEED;
  p.vx = moveDir * hSpeed;

  // Vertical movement
  if (p.onLadder) {
    if (explicitJumpJustPressed) {
      p.onLadder = false;
      p.vy = JUMP_VY;
      p.onGround = false;
      state.events.push({ type: 'jump', x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H });
    } else {
      const climbDir = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      p.vy = climbDir * 86;
      p.onGround = false;
      // Gently align into narrow 1-tile ladder shafts when climbing vertically
      if (moveDir === 0 && climbDir !== 0 && ladderCol !== -1) {
        const targetX = ladderCol * TILE_SIZE + (TILE_SIZE - PLAYER_W) / 2;
        const diff = targetX - p.x;
        const step = Math.min(Math.abs(diff), 120 * dt);
        p.x += Math.sign(diff) * step;
      }
    }
  } else if (p.inWater) {
    if (input.up || input.jump) {
      p.vy = SWIM_VY;
    } else if (input.down) {
      p.vy = 110;
    } else {
      p.vy = Math.min(MAX_SWIM_FALL, p.vy + SWIM_GRAVITY * dt);
    }
  } else {
    if (p.onGround) {
      p.coyoteTimer = state.modernFeel ? COYOTE_TIME : 0;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    }

    if (jumpJustPressed) {
      p.jumpBufferTimer = state.modernFeel ? JUMP_BUFFER_TIME : 0.016;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (p.jumpBufferTimer > 0 && (p.onGround || p.coyoteTimer > 0)) {
      p.vy = JUMP_VY;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      state.events.push({ type: 'jump', x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H });
    }

    p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * dt);
  }

  // Horizontal move & solid tile collision
  p.x += p.vx * dt;
  const topRow = Math.floor((p.y + 2) / TILE_SIZE);
  const botRow = Math.floor((p.y + PLAYER_H - 2) / TILE_SIZE);

  if (p.vx > 0) {
    const rightCol = Math.floor((p.x + PLAYER_W) / TILE_SIZE);
    for (let r = topRow; r <= botRow; r++) {
      if (isSolidTile(getTileAt(grid, rightCol, r))) {
        p.x = rightCol * TILE_SIZE - PLAYER_W;
        p.vx = 0;
        break;
      }
    }
  } else if (p.vx < 0) {
    const leftCol = Math.floor(p.x / TILE_SIZE);
    for (let r = topRow; r <= botRow; r++) {
      if (isSolidTile(getTileAt(grid, leftCol, r))) {
        p.x = (leftCol + 1) * TILE_SIZE;
        p.vx = 0;
        break;
      }
    }
  }

  // Vertical move & solid/platform collision
  const prevBottom = p.y + PLAYER_H;
  p.y += p.vy * dt;
  p.onGround = false;

  const leftCol = Math.floor((p.x + 2) / TILE_SIZE);
  const rightCol = Math.floor((p.x + PLAYER_W - 2) / TILE_SIZE);

  if (p.vy > 0) {
    const newBottomRow = Math.floor((p.y + PLAYER_H) / TILE_SIZE);
    const prevBottomRow = Math.floor((prevBottom - 0.5) / TILE_SIZE);

    for (let c = leftCol; c <= rightCol; c++) {
      const tile = getTileAt(grid, c, newBottomRow);
      const isCushion = tile === TILE.CUSHION;
      const isLadderTop = tile === TILE.LADDER && getTileAt(grid, c, newBottomRow - 1) !== TILE.LADDER;
      const stepOffGrace = wasOnLadder && !p.onLadder ? 8 : 4;
      const nearPlatformTop = prevBottom <= newBottomRow * TILE_SIZE + stepOffGrace;
      const crossedOneWay = (isOneWayTile(tile) || isLadderTop) && (prevBottomRow < newBottomRow || (!p.onLadder && nearPlatformTop)) && !(p.onLadder && input.down);
      if (isSolidTile(tile) || crossedOneWay) {
        p.y = newBottomRow * TILE_SIZE - PLAYER_H;
        if (isCushion) {
          p.vy = BOUNCE_VY;
          p.onGround = false;
          state.events.push({ type: 'bounce', x: p.x + PLAYER_W / 2, y: p.y + PLAYER_H });
        } else {
          p.vy = 0;
          p.onGround = true;
          p.onLadder = false;
          p.rollAngle = 0;
        }
        break;
      }
    }
  } else if (p.vy < 0 && !p.onLadder) {
    const headRow = Math.floor(p.y / TILE_SIZE);
    for (let c = leftCol; c <= rightCol; c++) {
      if (isSolidTile(getTileAt(grid, c, headRow))) {
        p.y = (headRow + 1) * TILE_SIZE;
        p.vy = 0;
        break;
      }
    }
  }

  // Classic Dizzy midair somersault spin
  if (!p.onGround && !p.onLadder && !p.inWater) {
    p.rollAngle += (p.facing || 1) * dt * 11;
  } else {
    p.rollAngle = 0;
  }

  // Auto-ride zipline when jumping into its start bracket in canopy
  for (const zip of roomDef.ziplines || []) {
    const sx = zip.startCol * TILE_SIZE + 8;
    const sy = zip.startRow * TILE_SIZE + 8;
    if (Math.abs(p.x + PLAYER_W / 2 - sx) <= 10 && Math.abs(p.y + PLAYER_H / 2 - sy) <= 10 && !p.onGround) {
      state.zipline = { ...zip, progress: 0 };
      state.events.push({ type: 'pickup' });
      break;
    }
  }

  // Hazard tile check
  const checkTop = Math.floor((p.y + 3) / TILE_SIZE);
  const checkBot = Math.floor((p.y + PLAYER_H - 2) / TILE_SIZE);
  for (let r = checkTop; r <= checkBot; r++) {
    for (let c = leftCol; c <= rightCol; c++) {
      if (getTileAt(grid, c, r) === TILE.HAZARD) {
        hurtPlayer(state, 24, -180);
      }
    }
  }

  // Collect Stars
  collectNearbyStars(state);

  // Room exits check
  if (p.x < -2 && roomDef.exits.left) {
    enterRoom(state, roomDef.exits.left.target, roomDef.exits.left.spawn.col, roomDef.exits.left.spawn.row);
    return;
  }
  if (p.x + PLAYER_W > PLAYFIELD_WIDTH + 2 && roomDef.exits.right) {
    enterRoom(state, roomDef.exits.right.target, roomDef.exits.right.spawn.col, roomDef.exits.right.spawn.row);
    return;
  }
  if (p.y < -2 && roomDef.exits.top) {
    enterRoom(state, roomDef.exits.top.target, roomDef.exits.top.spawn.col, roomDef.exits.top.spawn.row);
    return;
  }
  if (p.y + PLAYER_H > PLAYFIELD_HEIGHT + 2 && roomDef.exits.bottom) {
    enterRoom(state, roomDef.exits.bottom.target, roomDef.exits.bottom.spawn.col, roomDef.exits.bottom.spawn.row);
    return;
  }

  // Keep inside bounds if no exit on that edge
  if (!roomDef.exits.left) {
    p.x = Math.max(0, p.x);
  }
  if (!roomDef.exits.right) {
    p.x = Math.min(PLAYFIELD_WIDTH - PLAYER_W, p.x);
  }
  if (p.y > PLAYFIELD_HEIGHT - PLAYER_H && !roomDef.exits.bottom) {
    p.y = PLAYFIELD_HEIGHT - PLAYER_H;
    p.vy = 0;
    p.onGround = true;
  }

  updateEnemiesAndBoss(state, dt);
}

function collectNearbyStars(state) {
  const roomDef = ROOMS[state.currentRoomId];
  const p = state.player;
  for (const star of roomDef.stars || []) {
    if (state.collectedStars.has(star.id)) continue;
    const sx = star.col * TILE_SIZE + 2;
    const sy = star.row * TILE_SIZE + 2;
    if (overlapsRect(p.x, p.y, PLAYER_W, PLAYER_H, sx, sy, 12, 12)) {
      state.collectedStars.add(star.id);
      addScore(state, STAR_POINTS);
      state.events.push({ type: 'star', x: sx + 6, y: sy + 6 });
      if (state.collectedStars.size === TOTAL_STARS) {
        setDialogue(state, 'All 30 Stars!', "You've found every Star! Head to Wizard's Tower to shatter Zaks' barrier!", 4.5);
      }
    }
  }
}

export function getSerializableRunState(state) {
  return {
    version: 1,
    score: state.score,
    lives: state.lives,
    health: state.health,
    elapsedTime: state.elapsedTime,
    currentRoomId: state.currentRoomId,
    visitedRooms: Array.from(state.visitedRooms),
    inventory: [...state.inventory],
    selectedSlot: state.selectedSlot,
    collectedStars: Array.from(state.collectedStars),
    solvedPuzzles: Array.from(state.solvedPuzzles),
    partialPuzzles: state.partialPuzzles,
    worldItems: state.worldItems.map((i) => ({ ...i })),
    player: {
      x: state.player.x,
      y: state.player.y,
      facing: state.player.facing,
      safeSpawn: { ...state.player.safeSpawn },
    },
  };
}

export function restoreSavedRun(state, saved) {
  if (!saved || saved.version !== 1 || !ROOMS[saved.currentRoomId]) return false;
  startGame(state, { practiceMode: false });
  state.score = Number(saved.score) || 0;
  state.lives = Math.max(1, Number(saved.lives) || INITIAL_LIVES);
  state.health = Math.max(1, Number(saved.health) || MAX_HEALTH);
  state.elapsedTime = Number(saved.elapsedTime) || 0;
  state.currentRoomId = saved.currentRoomId;
  state.visitedRooms = new Set(saved.visitedRooms || [saved.currentRoomId]);
  state.inventory = Array.isArray(saved.inventory) ? saved.inventory.slice(0, INVENTORY_SLOTS) : [];
  state.selectedSlot = Number(saved.selectedSlot) || 0;
  state.collectedStars = new Set(saved.collectedStars || []);
  state.solvedPuzzles = new Set(saved.solvedPuzzles || []);
  state.partialPuzzles = saved.partialPuzzles || {};
  if (Array.isArray(saved.worldItems)) {
    state.worldItems = saved.worldItems.map((i) => ({ ...i }));
  }

  // Re-apply solved barrier states to room grids
  for (const roomId of ROOM_ORDER) {
    const roomDef = ROOMS[roomId];
    for (const barrier of roomDef.barriers || []) {
      if (state.solvedPuzzles.has(barrier.puzzleId)) {
        clearBarrier(state, roomId, barrier);
      }
    }
  }

  if (saved.player) {
    state.player.x = saved.player.x;
    state.player.y = saved.player.y;
    state.player.facing = saved.player.facing || 1;
    state.player.safeSpawn = saved.player.safeSpawn || {
      roomId: state.currentRoomId,
      x: saved.player.x,
      y: saved.player.y,
    };
  }
  state.dialogue = null;
  return true;
}
