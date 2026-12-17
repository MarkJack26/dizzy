export const GRID_COLS = 32;
export const GRID_ROWS = 16;
export const TILE_SIZE = 16;

export const PLAYFIELD_WIDTH = GRID_COLS * TILE_SIZE;  // 512
export const PLAYFIELD_HEIGHT = GRID_ROWS * TILE_SIZE; // 256
export const PLAYFIELD_X = 64;
export const PLAYFIELD_Y = 104;
export const HUD_HEIGHT = 104;
export const FRAME_BOTTOM = 40;
export const CANVAS_WIDTH = PLAYFIELD_WIDTH + PLAYFIELD_X * 2;               // 640
export const CANVAS_HEIGHT = PLAYFIELD_Y + PLAYFIELD_HEIGHT + FRAME_BOTTOM;  // 400

export const FIXED_DT = 1 / 60;

// Dizzy hitbox (classic egg proportions inside 18x20 sprite)
export const PLAYER_W = 12;
export const PLAYER_H = 18;

// Physics constants (tuned for crisp Dizzy jump + somersault arc)
export const MOVE_SPEED = 104;         // px/s
export const SWIM_SPEED = 78;          // px/s
export const JUMP_VY = -295;           // px/s (~64px max height, clears 3-4 tile ledges)
export const SWIM_VY = -135;           // px/s upward stroke in water
export const BOUNCE_VY = -395;         // px/s on castle chair cushions
export const GRAVITY = 680;            // px/s^2
export const SWIM_GRAVITY = 210;       // px/s^2
export const MAX_FALL_SPEED = 340;     // px/s
export const MAX_SWIM_FALL = 110;      // px/s
export const ZIPLINE_SPEED = 148;      // px/s
export const COYOTE_TIME = 0.085;      // seconds of ledge grace in modern feel
export const JUMP_BUFFER_TIME = 0.10;  // seconds of pre-land jump buffer in modern feel

export const INITIAL_LIVES = 3;
export const MAX_HEALTH = 100;
export const INVENTORY_SLOTS = 3;
export const TOTAL_STARS = 30;

export const STAR_POINTS = 100;
export const PUZZLE_POINTS = 250;
export const BOSS_HIT_POINTS = 300;
export const VICTORY_LIFE_BONUS = 500;

export const TILE = {
  EMPTY: '.',
  GROUND: '#',     // Solid terrain (earth, stone, cabin wall)
  PLATFORM: '=',   // One-way platform (wooden bridge, branch, balcony, shelf)
  TRUNK: '|',      // Background/passable tree trunk or pillar (visual only, or ladder if 'L')
  LADDER: 'H',     // Climbable ladder / vine / cabin stairs
  WATER: '~',      // Deep water (requires Flippers)
  HAZARD: '^',     // Spikes / brambles / moat / torch hazard
  CUSHION: 'B',    // Bouncy cushion / spring pad
  BARRIER: 'G',    // Conditional solid barrier (Weed, Boar, Fire, Moat Gap, Iron Gate, Starlight Barrier)
};

export const ITEMS = {
  match: { id: 'match', name: 'Dry Match', color: '#fbbf24', desc: 'A dry wooden matchstick. Good for lighting tinder.' },
  straw: { id: 'straw', name: 'Dry Straw', color: '#fde047', desc: 'Fluffy dry straw. Needs a spark to burn!' },
  cymbals: { id: 'cymbals', name: 'Cymbals', color: '#f59e0b', desc: 'Loud brass cymbals. Could wake the dead!' },
  weedkiller: { id: 'weedkiller', name: 'Weedkiller', color: '#a855f7', desc: 'Potent bottle of Snappy-Weed killer.' },
  ham: { id: 'ham', name: 'Cooked Ham', color: '#fb7185', desc: 'Juicy roast ham. Boars find it irresistible.' },
  gold_coin: { id: 'gold_coin', name: 'Gold Coin', color: '#facc15', desc: 'Shiny Keldor gold coin. Merchants love these.' },
  plank: { id: 'plank', name: 'Bridge Plank', color: '#d97706', desc: 'Sturdy oak plank for crossing broken moats.' },
  flippers: { id: 'flippers', name: 'Flippers', color: '#38bdf8', desc: "Denzil's cool blue flippers for deep diving." },
  silver_key: { id: 'silver_key', name: 'Silver Key', color: '#e2e8f0', desc: 'Ornate silver key from the sunken grotto.' },
  bucket: { id: 'bucket', name: 'Water Bucket', color: '#60a5fa', desc: 'Full wooden bucket of cold seawater.' },
  brass_key: { id: 'brass_key', name: 'Brass Key', color: '#fbbf24', desc: 'Heavy brass key to the Wizard Tower gate.' },
};

export const C64_PALETTE = {
  BLACK: '#000000',
  WHITE: '#ffffff',
  RED: '#883932',
  RED_BRIGHT: '#d83830',
  CYAN: '#67b6bd',
  PURPLE: '#8b3f96',
  PURPLE_BRIGHT: '#c870e8',
  GREEN: '#55a049',
  GREEN_LIGHT: '#94e089',
  BLUE: '#40318d',
  BLUE_LIGHT: '#7869c4',
  YELLOW: '#bfce72',
  GOLD: '#e8d840',
  ORANGE: '#8b5429',
  BROWN: '#574200',
  BROWN_DARK: '#3a2208',
  BARK: '#78561c',
  BARK_LIGHT: '#9a7028',
  GREY_LIGHT: '#b8b8b8',
  GREY_MID: '#787878',
};

export const NES_PALETTE = {
  SKY_CYAN: '#3cbcfc',
  SKY_NIGHT: '#000088',
  SKY_DUSK: '#201858',
  FOREST_GREEN: '#00a800',
  LEAF_BRIGHT: '#80d010',
  TRUNK_BROWN: '#a84400',
  WOOD_LIGHT: '#e49440',
  RAIL_RED: '#d82800',
  HUD_TAN: '#f8d8a8',
  HUD_BORDER: '#008800',
  GOLD: '#f8b800',
  PINK: '#f878f8',
  WHITE: '#fcfcfc',
  BLACK: '#000000',
};
