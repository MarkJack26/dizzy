# Dizzy — The Ultimate Cartoon Adventure (C64 Web Edition)

A browser-playable reimagining of the 1987 classic **Dizzy – The Ultimate Cartoon Adventure** featuring the iconic gnarled tree-trunk viewport frame, top canopy HUD (`SCORE`, `DIZZY`, `LIVES`, `HOLDING`), red-gloved egg hero, high-contrast C64 pixel aesthetic, 12 interconnected Yolkfolk rooms, 30 hidden stars, 3-slot inventory puzzles, Web Audio chiptune music, and automated GitHub Pages deployment.

## Features
- **Authentic 1987 C64 Presentation**: `CODE MASTERS PRESENTS / DIZZY! / THE OLIVER TWINS` title screen, gnarled tree-trunk border, top canopy HUD, and optional `Style: C64` / `Style: HD` and `CRT` scanline toggles.
- **12 Interconnected Rooms**: *Yolkfolk Treehouse Village*, *Denzil's Treehouse Cabin*, *Forest Floor & Dozy's Glade*, *Treehouse Canopy Bridges* (with zipline), *Enchanted Meadow & Boar Pass*, *Keldor Market Square*, *Crystal Mine Shaft* (with radial lantern light), *Subterranean Sunken Grotto*, *Pirate Cove & Galleon Deck*, *Zaks' Castle Courtyard*, *Wizard's Tower Ascent*, and *Zaks' Cloud Palace*.
- **Classic Inventory & Puzzles**: Thaw Denzil with Dry Straw & Dry Match for his Flippers, wake Dozy with Cymbals for Weedkiller, trade Gold Coins with Keldor's Troll, feed the Wild Boar, unlock Captain Blackheart's Chest, and shatter Zaks' 30-Star Magic Barrier.
- **Modern QoL**: Modern/Classic feel toggle (coyote time & jump buffering), Practice mode (`∞` lives), World Map & Quest Log, Arcade Leaderboard (`localStorage`), and mobile 8-way touch D-Pad.
- **CI/CD & Hosting**: Automated Node unit tests, syntax verification, and GitHub Pages deployment in `.github/workflows/deploy.yml` (requires **Settings → Pages → Source: GitHub Actions**).

## Controls
- **Move / Climb**: `Arrow Keys` or `WASD`
- **Jump**: `Space`, `Arrow Up`, or `W`
- **Act / Fire / Pick Up / Door**: `Control`, `E`, or `Enter`
- **Cycle Inventory / Drop Item**: `Q` or `Tab` / `X` or `Shift`
- **Pause**: `P`
- **Fullscreen**: `F`
- **Mute Sound / Music**: `M` / `B`
- **Return to Title**: `R` (×2)

## Local Development & Tests
```bash
npm test
npm start
```
Then open `http://localhost:8080`.
