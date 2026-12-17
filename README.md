# Dizzy — The Fantastic Adventures HD Edition

A modern, high-definition HTML5 Canvas reimagining of the 1991 NES classic **The Fantastic Adventures of Dizzy**, built with layered 3x HD (`1536×1104`) graphics, 12 interconnected Yolkfolk rooms, 30 hidden stars, classic 3-slot inventory puzzles, real-time mine lantern lighting, multi-channel Web Audio chiptune music, and automated GitHub Pages deployment.

## Features
- **12 Interconnected Rooms**: *Yolkfolk Treehouse Village*, *Denzil's Treehouse Cabin*, *Forest Floor & Dozy's Glade*, *Treehouse Canopy Bridges* (with zipline), *Enchanted Meadow & Boar Pass*, *Keldor Market Square*, *Crystal Mine Shaft* (with radial lantern light), *Subterranean Sunken Grotto*, *Pirate Cove & Galleon Deck*, *Zaks' Castle Courtyard*, *Wizard's Tower Ascent*, and *Zaks' Cloud Palace*.
- **Classic 3-Slot Inventory & Yolkfolk Puzzles**: Thaw Denzil with Dry Straw & Match for his Flippers, wake Dozy with Cymbals for Weedkiller, trade Gold Coins with Keldor's Troll, feed the Wild Boar, unlock Captain Blackheart's Chest, and shatter Zaks' 30-Star Magic Barrier.
- **Iconic NES Details**: 3D magenta `DIZZY™` title screen, foliage & bark HUD (`SCORE`, `STARS`, `HEALTH`, `INVENTORY`, `LIVES`), somersault jumping, and the classic *"Hocus pocus, Busy wizzy, Conjure up, Another dizzy"* stork & hourglass respawn cutscene.
- **Modern QoL + Retro Mode**: Modern/Classic feel toggle (coyote time & jump buffering), HD / NES Retro palette toggle, CRT scanlines, Practice mode (`∞` lives), World Map & Quest Log, Arcade Leaderboard (`localStorage`), and mobile 8-way touch D-Pad.
- **CI/CD & Hosting**: Automated Node unit tests, syntax verification, and GitHub Pages deployment in `.github/workflows/deploy.yml`.

## Controls
- **Move / Climb**: `Arrow Keys` or `WASD`
- **Jump**: `Space`, `Arrow Up`, or `W`
- **Interact / Pick Up / Use / Door**: `E` or `Enter`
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
