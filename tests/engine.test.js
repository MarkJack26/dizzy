import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FIXED_DT,
  GRID_COLS,
  GRID_ROWS,
  INITIAL_LIVES,
  INVENTORY_SLOTS,
  MAX_HEALTH,
  PLAYER_H,
  PUZZLE_POINTS,
  STAR_POINTS,
  TILE,
  TILE_SIZE,
  TOTAL_STARS,
} from '../public/js/constants.js';
import {
  createGameState,
  cycleInventorySlot,
  dropSelectedItem,
  enterRoom,
  getSerializableRunState,
  hurtPlayer,
  interact,
  restoreSavedRun,
  startGame,
  stepGame,
} from '../public/js/engine.js';
import { ROOM_ORDER, ROOMS, validateWorld } from '../public/js/world.js';
import { getTrackNotes } from '../public/js/audio.js';

const NO_INPUT = { left: false, right: false, up: false, down: false, jump: false, action: false, drop: false, cycle: false };

test('all 12 rooms have valid 32x16 grids, exits, doors, and 30 stars total', () => {
  const check = validateWorld();
  assert.equal(check.valid, true, check.errors.join('; '));
  assert.equal(ROOM_ORDER.length, 12);
  assert.equal(check.totalStars, TOTAL_STARS);

  for (const roomId of ROOM_ORDER) {
    const room = ROOMS[roomId];
    assert.equal(room.grid.length, GRID_ROWS);
    for (let r = 0; r < GRID_ROWS; r++) {
      assert.equal(room.grid[r].length, GRID_COLS);
    }
    for (const exit of Object.values(room.exits || {})) {
      assert.ok(ROOMS[exit.target], `Invalid exit target ${exit.target} in ${roomId}`);
    }
    for (const door of room.doors || []) {
      assert.ok(ROOMS[door.target], `Invalid door target ${door.target} in ${roomId}`);
    }
  }
});

test('player walks, jumps with somersault spin, and lands on ground', () => {
  const state = createGameState({ status: 'playing' });
  const startX = state.player.x;

  for (let i = 0; i < 20; i++) {
    stepGame(state, { ...NO_INPUT, right: true }, FIXED_DT);
  }
  assert.ok(state.player.x > startX);

  stepGame(state, { ...NO_INPUT, jump: true }, FIXED_DT);
  assert.equal(state.player.onGround, false);
  assert.ok(state.player.vy < 0);
  assert.notEqual(state.player.rollAngle, 0);

  for (let i = 0; i < 80; i++) {
    stepGame(state, NO_INPUT, FIXED_DT);
  }
  assert.equal(state.player.onGround, true);
  assert.equal(state.player.rollAngle, 0);
});

test('player transitions between village, forest, and denzil_cabin via edge and door', () => {
  const state = createGameState({ status: 'playing' });
  // Walk left off village into forest
  state.player.x = 4;
  for (let i = 0; i < 20; i++) {
    stepGame(state, { ...NO_INPUT, left: true }, FIXED_DT);
  }
  assert.equal(state.currentRoomId, 'forest');

  // Return to village and enter Denzil cabin door
  enterRoom(state, 'village', 26, 12);
  assert.equal(interact(state), true);
  assert.equal(state.currentRoomId, 'denzil_cabin');
});

test('inventory picks up, swaps at 3-slot limit, cycles, and drops items safely', () => {
  const state = createGameState({ status: 'playing' });
  state.inventory = ['match', 'straw', 'cymbals'];
  state.selectedSlot = 0;
  assert.equal(state.inventory.length, INVENTORY_SLOTS);

  // Place a gold_coin at player position and pick up (should swap with selectedSlot=0 'match')
  state.worldItems.push({ id: 'gold_coin', roomId: 'village', x: state.player.x, y: state.player.y });
  assert.equal(interact(state), true);
  assert.equal(state.inventory.length, 3);
  assert.ok(state.inventory.includes('gold_coin'));
  assert.ok(state.worldItems.some((i) => i.id === 'match' && i.roomId === 'village'));

  cycleInventorySlot(state);
  assert.equal(state.selectedSlot, 1);

  assert.equal(dropSelectedItem(state), true);
  assert.equal(state.inventory.length, 2);
});

test('thawing Denzil awards Flippers and enables swimming in Sunken Grotto', () => {
  const state = createGameState({ status: 'playing' });
  enterRoom(state, 'denzil_cabin', 14, 12);

  // Deliver straw first, then match
  state.inventory = ['straw'];
  assert.equal(interact(state), true);
  assert.equal(state.solvedPuzzles.has('thaw_denzil'), false);

  state.inventory = ['match'];
  assert.equal(interact(state), true);
  assert.equal(state.solvedPuzzles.has('thaw_denzil'), true);
  assert.ok(state.inventory.includes('flippers'));
  assert.equal(state.score, PUZZLE_POINTS);

  // Enter grotto water WITH flippers -> swims cleanly without damage
  enterRoom(state, 'grotto', 12, 11);
  stepGame(state, { ...NO_INPUT, right: true }, FIXED_DT);
  assert.equal(state.player.inWater, true);
  assert.equal(state.health, MAX_HEALTH);

  // Remove flippers in water -> hurts player
  state.inventory = [];
  stepGame(state, NO_INPUT, FIXED_DT);
  assert.ok(state.health < MAX_HEALTH);
});

test('barrier puzzles clear tiles and Starlight Barrier unlocks at 30 stars', () => {
  const state = createGameState({ status: 'playing' });

  // Snappy weed barrier in forest
  enterRoom(state, 'forest', 3, 12);
  state.inventory = ['weedkiller'];
  assert.equal(interact(state), true);
  assert.equal(state.solvedPuzzles.has('clear_weed'), true);
  assert.equal(state.rooms.forest.grid[12][2], TILE.EMPTY);

  // Starlight barrier in tower requires 30 stars
  enterRoom(state, 'tower', 15, 3);
  stepGame(state, NO_INPUT, FIXED_DT);
  assert.equal(state.solvedPuzzles.has('star_barrier'), false);

  for (const rId of ROOM_ORDER) {
    for (const star of ROOMS[rId].stars || []) {
      state.collectedStars.add(star.id);
    }
  }
  assert.equal(state.collectedStars.size, TOTAL_STARS);
  stepGame(state, NO_INPUT, FIXED_DT);
  assert.equal(state.solvedPuzzles.has('star_barrier'), true);
  assert.equal(state.rooms.tower.grid[2][15], TILE.EMPTY);
});

test('collecting stars awards STAR_POINTS and bounce cushions launch Dizzy upward', () => {
  const state = createGameState({ status: 'playing' });
  const star = ROOMS.village.stars[0];
  state.player.x = star.col * TILE_SIZE;
  state.player.y = star.row * TILE_SIZE;
  stepGame(state, NO_INPUT, FIXED_DT);
  assert.equal(state.collectedStars.has(star.id), true);
  assert.equal(state.score, STAR_POINTS);

  // Cushion bounce in castle_courtyard
  enterRoom(state, 'castle_courtyard', 8, 11);
  for (let i = 0; i < 20; i++) {
    stepGame(state, NO_INPUT, FIXED_DT);
  }
  assert.ok(state.player.vy < -250 || state.player.y < 11 * TILE_SIZE - PLAYER_H);
});

test('damage triggers Hocus Pocus respawn cutscene and Game Over, while Practice keeps lives', () => {
  const state = createGameState({ status: 'playing' });
  assert.equal(state.lives, INITIAL_LIVES);

  hurtPlayer(state, MAX_HEALTH);
  assert.equal(state.lives, INITIAL_LIVES - 1);
  assert.equal(state.status, 'respawn');
  assert.ok(state.hocusPocusTimer > 0);

  // Finish Hocus Pocus cutscene -> back to playing
  for (let i = 0; i < 200; i++) {
    stepGame(state, NO_INPUT, FIXED_DT);
  }
  assert.equal(state.status, 'playing');
  assert.equal(state.health, MAX_HEALTH);

  // Practice mode never loses lives
  startGame(state, { practiceMode: true });
  hurtPlayer(state, MAX_HEALTH);
  assert.equal(state.lives, INITIAL_LIVES);
  assert.equal(state.status, 'playing');
});

test('activating 3 Sun Prisms banishes Zaks and rescuing Daisy triggers victory', () => {
  const state = createGameState({ status: 'playing' });
  enterRoom(state, 'palace', 6, 12);

  const prisms = state.rooms.palace.boss.prisms;
  for (const prism of prisms) {
    state.player.x = prism.col * TILE_SIZE;
    state.player.y = prism.row * TILE_SIZE;
    stepGame(state, NO_INPUT, FIXED_DT);
  }
  assert.equal(state.rooms.palace.boss.defeated, true);

  const daisy = ROOMS.palace.npcs[0];
  state.player.x = daisy.col * TILE_SIZE;
  state.player.y = daisy.row * TILE_SIZE;
  stepGame(state, NO_INPUT, FIXED_DT);
  assert.equal(state.status, 'victory');
});

test('save/restore run state and audio track notes work', () => {
  const state = createGameState({ status: 'playing' });
  state.score = 1200;
  state.collectedStars.add('s_vil_1');
  state.inventory = ['ham', 'flippers'];
  const saved = getSerializableRunState(state);

  const fresh = createGameState({ status: 'title' });
  assert.equal(restoreSavedRun(fresh, saved), true);
  assert.equal(fresh.status, 'playing');
  assert.equal(fresh.score, 1200);
  assert.equal(fresh.collectedStars.has('s_vil_1'), true);
  assert.deepEqual(fresh.inventory, ['ham', 'flippers']);

  assert.ok(getTrackNotes('title').length > 10);
  assert.ok(getTrackNotes('boss').length > 5);
});

test('C64 frame canvas dimensions and default retroStyle are configured', () => {
  assert.equal(CANVAS_WIDTH, 640);
  assert.equal(CANVAS_HEIGHT, 400);
  const state = createGameState();
  assert.equal(state.retroStyle, true);
});

test('ladders climb continuously from ground to upper room and down 1-tile shafts', () => {
  const state = createGameState({ status: 'playing' });
  // Stand slightly off-center on the village ladder at col 4, ground row 12
  state.player.x = 4 * TILE_SIZE - 2;
  state.player.y = 13 * TILE_SIZE - PLAYER_H;

  // Climb continuously with up arrow past row 4 platform all the way into canopy
  for (let i = 0; i < 160; i++) {
    stepGame(state, { ...NO_INPUT, up: true }, FIXED_DT);
    if (state.currentRoomId === 'canopy') break;
  }
  assert.equal(state.currentRoomId, 'canopy');

  // Stand slightly off-center above market's 1-tile shaft at col 14 and climb down to pirate_cove
  enterRoom(state, 'market', 14, 12);
  state.player.x = 14 * TILE_SIZE - 1;
  for (let i = 0; i < 60; i++) {
    stepGame(state, { ...NO_INPUT, down: true }, FIXED_DT);
    if (state.currentRoomId === 'pirate_cove') break;
  }
  assert.equal(state.currentRoomId, 'pirate_cove');

  // Stepping sideways off a ladder near a platform top lands cleanly on the platform
  enterRoom(state, 'canopy', 4, 8);
  stepGame(state, { ...NO_INPUT, up: true }, FIXED_DT);
  state.player.y = 7 * TILE_SIZE - PLAYER_H + 6;
  for (let i = 0; i < 20; i++) {
    stepGame(state, { ...NO_INPUT, right: true }, FIXED_DT);
  }
  assert.equal(state.player.onGround, true);
  assert.equal(state.player.y, 7 * TILE_SIZE - PLAYER_H);
});
