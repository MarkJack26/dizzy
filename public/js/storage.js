const KEYS = {
  HIGH_SCORE: 'dizzy_hd_high_score',
  LEADERBOARD: 'dizzy_hd_leaderboard',
  SETTINGS: 'dizzy_hd_settings',
  SAVED_RUN: 'dizzy_hd_saved_run',
};

const DEFAULT_SETTINGS = {
  modernFeel: true,
  retroStyle: false,
  musicEnabled: true,
  sfxMuted: false,
  scanlines: false,
  musicVolume: 0.55,
  sfxVolume: 0.75,
};

function safeStorage() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSettings() {
  const ls = safeStorage();
  if (!ls) return { ...DEFAULT_SETTINGS };
  try {
    const raw = JSON.parse(ls.getItem(KEYS.SETTINGS) || '{}');
    return { ...DEFAULT_SETTINGS, ...raw };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  const ls = safeStorage();
  if (!ls) return;
  try {
    ls.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadHighScore() {
  const ls = safeStorage();
  if (!ls) return 0;
  return Number(ls.getItem(KEYS.HIGH_SCORE) || 0) || 0;
}

export function saveHighScore(score) {
  const ls = safeStorage();
  if (!ls) return;
  try {
    const prev = loadHighScore();
    if (score > prev) {
      ls.setItem(KEYS.HIGH_SCORE, String(score));
    }
  } catch {
    // ignore
  }
}

export function loadLeaderboard() {
  const ls = safeStorage();
  if (!ls) return [];
  try {
    const arr = JSON.parse(ls.getItem(KEYS.LEADERBOARD) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function addLeaderboardEntry({ initials, score, stars, time, victory }) {
  const ls = safeStorage();
  const list = loadLeaderboard();
  list.push({
    initials: (initials || 'DIZ').toUpperCase().slice(0, 3),
    score: Number(score) || 0,
    stars: Number(stars) || 0,
    time: Number(time) || 0,
    victory: Boolean(victory),
    date: Date.now(),
  });
  list.sort((a, b) => b.score - a.score || a.time - b.time);
  const top5 = list.slice(0, 5);
  if (ls) {
    try {
      ls.setItem(KEYS.LEADERBOARD, JSON.stringify(top5));
    } catch {
      // ignore
    }
  }
  return top5;
}

export function loadSavedRun() {
  const ls = safeStorage();
  if (!ls) return null;
  try {
    return JSON.parse(ls.getItem(KEYS.SAVED_RUN) || 'null');
  } catch {
    return null;
  }
}

export function saveRunState(run) {
  const ls = safeStorage();
  if (!ls) return;
  try {
    ls.setItem(KEYS.SAVED_RUN, JSON.stringify(run));
  } catch {
    // ignore
  }
}

export function clearSavedRun() {
  const ls = safeStorage();
  if (!ls) return;
  try {
    ls.removeItem(KEYS.SAVED_RUN);
  } catch {
    // ignore
  }
}
