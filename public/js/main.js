import { RetroAudio } from './audio.js';
import { CANVAS_HEIGHT, CANVAS_WIDTH, FIXED_DT, TOTAL_STARS } from './constants.js';
import {
  createGameState,
  cycleInventorySlot,
  getSerializableRunState,
  restoreSavedRun,
  startGame,
  stepGame,
} from './engine.js';
import { ParticleSystem } from './particles.js';
import { formatTime, renderGame } from './renderer.js';
import {
  addLeaderboardEntry,
  clearSavedRun,
  loadHighScore,
  loadLeaderboard,
  loadSavedRun,
  loadSettings,
  saveHighScore,
  saveRunState,
  saveSettings,
} from './storage.js';
import { ROOM_ORDER, ROOMS } from './world.js';

const RENDER_SCALE = 3; // Crisp 1536x1104 HD backing canvas

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_WIDTH * RENDER_SCALE;
canvas.height = CANVAS_HEIGHT * RENDER_SCALE;

const initialSettings = loadSettings();

const audio = new RetroAudio();
audio.musicVolume = initialSettings.musicVolume;
audio.sfxVolume = initialSettings.sfxVolume;
audio.sfxMuted = initialSettings.sfxMuted;
audio.musicEnabled = initialSettings.musicEnabled;
audio.setTrackMode('title');

const particles = new ParticleSystem();
let pendingScoreSave = null;
let autoOpenStatsTimer = 0;
let confirmTitleTimer = 0;
let prevGamepadStart = false;

const state = createGameState({
  highScore: loadHighScore(),
  status: 'title',
  modernFeel: initialSettings.modernFeel,
  practiceMode: false,
  retroStyle: initialSettings.retroStyle,
});

const kbInput = { left: false, right: false, up: false, down: false, jump: false, action: false, drop: false, cycle: false };
const touchInput = { dpadLeft: false, dpadRight: false, dpadUp: false, dpadDown: false, jumpBtn: false, actBtn: false, dropBtn: false };
const gpInput = { left: false, right: false, up: false, down: false, jump: false, action: false };
const mergedInput = { left: false, right: false, up: false, down: false, jump: false, action: false, drop: false, cycle: false };

const appShell = document.getElementById('app-shell');
const btnResumeRun = document.getElementById('btn-resume-run');
const btnPractice = document.getElementById('btn-practice');
const btnFeel = document.getElementById('btn-feel');
const btnStyle = document.getElementById('btn-style');
const btnMute = document.getElementById('btn-mute');
const btnMusic = document.getElementById('btn-music');
const btnPause = document.getElementById('btn-pause');
const btnScanlines = document.getElementById('btn-scanlines');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnStats = document.getElementById('btn-stats');
const btnMap = document.getElementById('btn-map');
const cabinet = document.getElementById('cabinet');
const zonePillsEl = document.getElementById('zone-pills');
const volMusic = document.getElementById('vol-music');
const volSfx = document.getElementById('vol-sfx');

// Modals
const statsModal = document.getElementById('stats-modal');
const statsClose = document.getElementById('stats-close');
const initialsBox = document.getElementById('initials-box');
const initialsInput = document.getElementById('initials-input');
const initialsSave = document.getElementById('initials-save');
const leaderboardBody = document.getElementById('leaderboard-body');
const roomStatsBody = document.getElementById('room-stats-body');

const mapModal = document.getElementById('map-modal');
const mapClose = document.getElementById('map-close');
const mapGridEl = document.getElementById('map-grid');
const questListEl = document.getElementById('quest-list');

// Touch controls
const touchDpad = document.getElementById('touch-dpad');
const touchJump = document.getElementById('touch-jump');
const touchAct = document.getElementById('touch-act');
const touchDrop = document.getElementById('touch-drop');
const touchPause = document.getElementById('touch-pause');

function persistSettings() {
  saveSettings({
    modernFeel: state.modernFeel,
    retroStyle: state.retroStyle,
    musicEnabled: audio.musicEnabled,
    sfxMuted: audio.sfxMuted,
    scanlines: cabinet.classList.contains('scanlines'),
    musicVolume: audio.musicVolume,
    sfxVolume: audio.sfxVolume,
  });
}

function updateToolbarButtons() {
  btnPractice.textContent = `Practice: ${state.practiceMode ? 'ON' : 'OFF'}`;
  btnPractice.classList.toggle('active', state.practiceMode);

  btnFeel.textContent = `Feel: ${state.modernFeel ? 'Modern' : 'Classic'}`;
  btnFeel.classList.toggle('active', state.modernFeel);

  btnStyle.textContent = `Style: ${state.retroStyle ? 'C64' : 'HD'}`;
  btnStyle.classList.toggle('active', state.retroStyle);

  btnMute.textContent = audio.sfxMuted ? 'Sound: OFF (M)' : 'Sound: ON (M)';
  btnMute.classList.toggle('active', !audio.sfxMuted);

  btnMusic.textContent = audio.musicEnabled ? 'Music: ON (B)' : 'Music: OFF (B)';
  btnMusic.classList.toggle('active', audio.musicEnabled);

  btnPause.textContent = state.status === 'paused' ? 'Resume (P)' : 'Pause (P)';
  btnPause.classList.toggle('active', state.status === 'paused');

  const crtOn = cabinet.classList.contains('scanlines');
  btnScanlines.textContent = crtOn ? 'CRT: ON' : 'CRT: OFF';
  btnScanlines.classList.toggle('active', crtOn);

  const saved = loadSavedRun();
  btnResumeRun.classList.toggle('hidden', !saved || state.status === 'playing');
}

function renderZonePills() {
  zonePillsEl.innerHTML = '';
  for (const roomId of ROOM_ORDER) {
    const room = ROOMS[roomId];
    const pill = document.createElement('span');
    const starsTotal = (room.stars || []).length;
    const starsGot = (room.stars || []).filter((s) => state.collectedStars.has(s.id)).length;
    pill.className = 'zone-pill';
    if (state.currentRoomId === roomId) pill.classList.add('active');
    else if (state.visitedRooms.has(roomId)) pill.classList.add('visited');
    pill.textContent = `${room.name.split(' ')[0]} ${starsGot}/${starsTotal}`;
    pill.title = `${room.name} (${starsGot}/${starsTotal} Stars)`;
    zonePillsEl.appendChild(pill);
  }
}

function syncAudioTrack() {
  if (state.status === 'title') {
    audio.setTrackMode('title');
  } else if (state.status === 'playing' || state.status === 'respawn') {
    audio.setTrackMode(ROOMS[state.currentRoomId].music || 'village');
  }
}

function beginNewRun() {
  audio.unlock();
  pendingScoreSave = null;
  autoOpenStatsTimer = 0;
  particles.clear();
  startGame(state, { practiceMode: state.practiceMode });
  syncAudioTrack();
  renderZonePills();
  updateToolbarButtons();
  canvas.focus();
}

function resumeSavedRun() {
  const saved = loadSavedRun();
  if (!saved) return;
  audio.unlock();
  particles.clear();
  restoreSavedRun(state, saved);
  syncAudioTrack();
  renderZonePills();
  updateToolbarButtons();
  canvas.focus();
}

function togglePause() {
  if (state.status === 'playing') {
    state.status = 'paused';
    saveRunState(getSerializableRunState(state));
  } else if (state.status === 'paused') {
    state.status = 'playing';
  }
  updateToolbarButtons();
}

function openStatsModal(showInitials = false) {
  renderStatsTables();
  initialsBox.classList.toggle('hidden', !showInitials);
  statsModal.classList.remove('hidden');
  if (showInitials) initialsInput.focus();
}

function renderStatsTables() {
  const board = loadLeaderboard();
  leaderboardBody.innerHTML = board.length
    ? board
        .map(
          (row, idx) =>
            `<tr><td>${idx + 1}</td><td>${row.initials}</td><td>${row.score}</td><td>${row.stars}/${TOTAL_STARS}</td><td>${formatTime(row.time)}</td></tr>`,
        )
        .join('')
    : '<tr><td colspan="5">No recorded runs yet — rescue Daisy!</td></tr>';

  roomStatsBody.innerHTML = ROOM_ORDER.map((roomId) => {
    const r = ROOMS[roomId];
    const total = (r.stars || []).length;
    const got = (r.stars || []).filter((s) => state.collectedStars.has(s.id)).length;
    return `<tr><td>${r.name}</td><td>${got}/${total}</td><td>${state.visitedRooms.has(roomId) ? 'Visited' : '—'}</td></tr>`;
  }).join('');
}

function openMapModal() {
  mapGridEl.innerHTML = '';
  for (const roomId of ROOM_ORDER) {
    const r = ROOMS[roomId];
    const total = (r.stars || []).length;
    const got = (r.stars || []).filter((s) => state.collectedStars.has(s.id)).length;
    const card = document.createElement('div');
    card.className = 'map-card';
    if (state.currentRoomId === roomId) card.classList.add('current');
    else if (state.visitedRooms.has(roomId)) card.classList.add('visited');
    card.style.gridColumn = String((r.mapPos?.x ?? 0) + 1);
    card.style.gridRow = String((r.mapPos?.y ?? 0) + 1);
    card.innerHTML = `<strong>${r.name}</strong><span>★ ${got}/${total}</span>`;
    mapGridEl.appendChild(card);
  }

  const quests = [
    { id: 'thaw_denzil', label: 'Thaw Denzil in his cabin (Dry Straw + Dry Match → Flippers)' },
    { id: 'wake_dozy', label: 'Wake Dozy in the Forest (Cymbals → Weedkiller)' },
    { id: 'clear_weed', label: 'Clear Snappy Weed blocking the Crystal Mine (Weedkiller)' },
    { id: 'tame_boar', label: 'Distract the Wild Boar in the Meadow (Cooked Ham)' },
    { id: 'buy_plank', label: 'Buy Bridge Plank from Keldor Troll (Gold Coin → Bridge Plank)' },
    { id: 'build_bridge', label: 'Bridge the broken Castle Moat (Bridge Plank)' },
    { id: 'open_chest', label: "Unlock Captain's Chest in Pirate Cove (Silver Key → Water Bucket)" },
    { id: 'douse_fire', label: 'Extinguish Castle Courtyard Flames (Water Bucket)' },
    { id: 'unlock_tower', label: "Unlock Wizard's Tower Iron Gate (Brass Key)" },
    { id: 'star_barrier', label: "Shatter Zaks' 30-Star Magic Barrier" },
  ];
  questListEl.innerHTML = quests
    .map(
      (q) =>
        `<li class="${state.solvedPuzzles.has(q.id) ? 'done' : ''}">${state.solvedPuzzles.has(q.id) ? '✓' : '○'} ${q.label}</li>`,
    )
    .join('');

  mapModal.classList.remove('hidden');
}

// Event bindings
btnResumeRun.addEventListener('click', resumeSavedRun);
btnPractice.addEventListener('click', () => {
  state.practiceMode = !state.practiceMode;
  updateToolbarButtons();
  canvas.focus();
});
btnFeel.addEventListener('click', () => {
  state.modernFeel = !state.modernFeel;
  persistSettings();
  updateToolbarButtons();
  canvas.focus();
});
btnStyle.addEventListener('click', () => {
  state.retroStyle = !state.retroStyle;
  persistSettings();
  updateToolbarButtons();
  canvas.focus();
});
btnMute.addEventListener('click', () => {
  audio.sfxMuted = !audio.sfxMuted;
  persistSettings();
  updateToolbarButtons();
  canvas.focus();
});
btnMusic.addEventListener('click', () => {
  audio.musicEnabled = !audio.musicEnabled;
  if (audio.musicEnabled) audio.unlock();
  else audio.stopLoop();
  persistSettings();
  updateToolbarButtons();
  canvas.focus();
});
btnPause.addEventListener('click', () => {
  togglePause();
  canvas.focus();
});
btnScanlines.addEventListener('click', () => {
  cabinet.classList.toggle('scanlines');
  persistSettings();
  updateToolbarButtons();
  canvas.focus();
});
btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) appShell.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
  canvas.focus();
});
btnStats.addEventListener('click', () => openStatsModal(false));
statsClose.addEventListener('click', () => statsModal.classList.add('hidden'));
btnMap.addEventListener('click', openMapModal);
mapClose.addEventListener('click', () => mapModal.classList.add('hidden'));

initialsSave.addEventListener('click', () => {
  if (!pendingScoreSave) return;
  addLeaderboardEntry({
    initials: initialsInput.value || 'DIZ',
    ...pendingScoreSave,
  });
  pendingScoreSave = null;
  initialsBox.classList.add('hidden');
  renderStatsTables();
});

volMusic.value = String(Math.round(audio.musicVolume * 100));
volSfx.value = String(Math.round(audio.sfxVolume * 100));
volMusic.addEventListener('input', () => {
  audio.musicVolume = Number(volMusic.value) / 100;
  persistSettings();
});
volSfx.addEventListener('input', () => {
  audio.sfxVolume = Number(volSfx.value) / 100;
  persistSettings();
});

canvas.addEventListener('click', (e) => {
  audio.unlock();
  if (state.status === 'title' || state.status === 'gameover' || state.status === 'victory') {
    beginNewRun();
    return;
  }
  // Allow clicking inventory slots in HUD!
  const rect = canvas.getBoundingClientRect();
  const cx = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
  const cy = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
  if (cy >= 67 && cy <= 87) {
    for (let i = 0; i < 3; i++) {
      const sx = 432 + i * 24;
      if (cx >= sx && cx <= sx + 20 && i < state.inventory.length) {
        state.selectedSlot = i;
        break;
      }
    }
  }
  canvas.focus();
});

window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  audio.unlock();
  const code = e.code;

  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
    e.preventDefault();
  }

  if (state.status === 'title' || state.status === 'gameover' || state.status === 'victory') {
    if (code === 'Space' || code === 'Enter' || code === 'ControlLeft' || code === 'ControlRight') {
      beginNewRun();
      return;
    }
  }

  if (code === 'KeyP') togglePause();
  if (code === 'KeyM') {
    audio.sfxMuted = !audio.sfxMuted;
    persistSettings();
    updateToolbarButtons();
  }
  if (code === 'KeyB') {
    audio.musicEnabled = !audio.musicEnabled;
    if (audio.musicEnabled) audio.unlock();
    else audio.stopLoop();
    persistSettings();
    updateToolbarButtons();
  }
  if (code === 'KeyF') btnFullscreen.click();
  if (code === 'KeyR') {
    if (confirmTitleTimer > 0) {
      confirmTitleTimer = 0;
      state.status = 'title';
      syncAudioTrack();
      updateToolbarButtons();
    } else {
      confirmTitleTimer = 1.6;
    }
  }

  if (code === 'ArrowLeft' || code === 'KeyA') kbInput.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') kbInput.right = true;
  if (code === 'ArrowUp' || code === 'KeyW') kbInput.up = true;
  if (code === 'ArrowDown' || code === 'KeyS') kbInput.down = true;
  if (code === 'Space') kbInput.jump = true;
  if (code === 'KeyE' || code === 'Enter' || code === 'ControlLeft' || code === 'ControlRight') kbInput.action = true;
  if (code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') kbInput.drop = true;
  if (code === 'KeyQ' || code === 'Tab') {
    e.preventDefault();
    kbInput.cycle = true;
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') kbInput.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') kbInput.right = false;
  if (code === 'ArrowUp' || code === 'KeyW') kbInput.up = false;
  if (code === 'ArrowDown' || code === 'KeyS') kbInput.down = false;
  if (code === 'Space') kbInput.jump = false;
  if (code === 'KeyE' || code === 'Enter' || code === 'ControlLeft' || code === 'ControlRight') kbInput.action = false;
  if (code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') kbInput.drop = false;
  if (code === 'KeyQ' || code === 'Tab') kbInput.cycle = false;
});

// Continuous 8-way Cross D-Pad (matching manic-miner)
function updateDpadFromPoint(clientX, clientY) {
  const rect = touchDpad.getBoundingClientRect();
  const dx = clientX - (rect.left + rect.width / 2);
  const dy = clientY - (rect.top + rect.height / 2);
  const dist = Math.hypot(dx, dy);
  if (dist < 10) {
    touchInput.dpadLeft = false;
    touchInput.dpadRight = false;
    touchInput.dpadUp = false;
    touchInput.dpadDown = false;
    return;
  }
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  touchInput.dpadRight = angle > -67.5 && angle < 67.5;
  touchInput.dpadLeft = angle > 112.5 || angle < -112.5;
  touchInput.dpadUp = angle > -157.5 && angle < -22.5;
  touchInput.dpadDown = angle > 22.5 && angle < 157.5;
}

let dpadActive = false;
touchDpad.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  audio.unlock();
  dpadActive = true;
  touchDpad.setPointerCapture(e.pointerId);
  updateDpadFromPoint(e.clientX, e.clientY);
});
touchDpad.addEventListener('pointermove', (e) => {
  if (!dpadActive) return;
  updateDpadFromPoint(e.clientX, e.clientY);
});
const clearDpad = () => {
  dpadActive = false;
  touchInput.dpadLeft = false;
  touchInput.dpadRight = false;
  touchInput.dpadUp = false;
  touchInput.dpadDown = false;
};
touchDpad.addEventListener('pointerup', clearDpad);
touchDpad.addEventListener('pointercancel', clearDpad);

function bindTouchBtn(el, key) {
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    touchInput[key] = true;
  });
  const off = () => {
    touchInput[key] = false;
  };
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
}
bindTouchBtn(touchJump, 'jumpBtn');
bindTouchBtn(touchAct, 'actBtn');
bindTouchBtn(touchDrop, 'dropBtn');
touchPause.addEventListener('click', togglePause);

function pollGamepad() {
  const pads = navigator.getGamepads?.() || [];
  const gp = pads[0];
  if (!gp) {
    gpInput.left = false;
    gpInput.right = false;
    gpInput.up = false;
    gpInput.down = false;
    gpInput.jump = false;
    gpInput.action = false;
    return;
  }
  const ax = gp.axes[0] || 0;
  const ay = gp.axes[1] || 0;
  gpInput.left = ax < -0.35 || gp.buttons[14]?.pressed;
  gpInput.right = ax > 0.35 || gp.buttons[15]?.pressed;
  gpInput.up = ay < -0.45 || gp.buttons[12]?.pressed;
  gpInput.down = ay > 0.45 || gp.buttons[13]?.pressed;
  gpInput.jump = Boolean(gp.buttons[0]?.pressed);
  gpInput.action = Boolean(gp.buttons[2]?.pressed || gp.buttons[1]?.pressed);
  const startBtn = Boolean(gp.buttons[9]?.pressed);
  if (startBtn && !prevGamepadStart) {
    if (state.status === 'title') beginNewRun();
    else togglePause();
  }
  prevGamepadStart = startBtn;
}

function handleEvents() {
  for (const ev of state.events) {
    if (ev.type === 'jump') audio.playJump();
    else if (ev.type === 'bounce') audio.playBounce();
    else if (ev.type === 'star') {
      audio.playStar();
      particles.emitBurst(ev.x, ev.y, '#fde047', 16, 95, 0.55);
      renderZonePills();
    } else if (ev.type === 'pickup') {
      audio.playPickup();
      if (ev.x != null) particles.emitSparkle(ev.x, ev.y, '#7dd3fc');
    } else if (ev.type === 'puzzle') {
      audio.playPuzzle();
      if (ev.x != null) particles.emitBurst(ev.x, ev.y, '#38bdf8', 22, 110, 0.7);
    } else if (ev.type === 'door') {
      audio.playDoor();
    } else if (ev.type === 'splash') {
      particles.emitSplash(ev.x, ev.y);
    } else if (ev.type === 'hurt') {
      audio.playHurt();
      particles.emitBurst(ev.x, ev.y, '#fb7185', 14, 80, 0.45);
    } else if (ev.type === 'hocuspocus') {
      audio.playHocusPocus();
    } else if (ev.type === 'room') {
      syncAudioTrack();
      renderZonePills();
      if (!state.practiceMode) saveRunState(getSerializableRunState(state));
    } else if (ev.type === 'gameover' || ev.type === 'victory') {
      if (ev.type === 'victory') audio.playVictory();
      saveHighScore(state.highScore);
      clearSavedRun();
      if (!state.practiceMode && state.score > 0) {
        pendingScoreSave = {
          score: state.score,
          stars: state.collectedStars.size,
          time: state.elapsedTime,
          victory: ev.type === 'victory',
        };
        autoOpenStatsTimer = 1.6;
      }
      updateToolbarButtons();
    }
  }
}

let lastTime = performance.now();
let accumulator = 0;

if (initialSettings.scanlines) {
  cabinet.classList.add('scanlines');
}
renderZonePills();
updateToolbarButtons();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += dt;

  if (confirmTitleTimer > 0) confirmTitleTimer = Math.max(0, confirmTitleTimer - dt);
  if (autoOpenStatsTimer > 0) {
    autoOpenStatsTimer -= dt;
    if (autoOpenStatsTimer <= 0 && pendingScoreSave) {
      openStatsModal(true);
    }
  }

  pollGamepad();
  mergedInput.left = kbInput.left || touchInput.dpadLeft || gpInput.left;
  mergedInput.right = kbInput.right || touchInput.dpadRight || gpInput.right;
  mergedInput.up = kbInput.up || touchInput.dpadUp || gpInput.up;
  mergedInput.down = kbInput.down || touchInput.dpadDown || gpInput.down;
  mergedInput.jump = kbInput.jump || touchInput.jumpBtn || gpInput.jump;
  mergedInput.action = kbInput.action || touchInput.actBtn || gpInput.action;
  mergedInput.drop = kbInput.drop || touchInput.dropBtn;
  mergedInput.cycle = kbInput.cycle;

  while (accumulator >= FIXED_DT) {
    stepGame(state, mergedInput, FIXED_DT);
    handleEvents();
    particles.update(FIXED_DT);
    accumulator -= FIXED_DT;
  }

  renderGame(ctx, state, particles, now / 1000, RENDER_SCALE);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
