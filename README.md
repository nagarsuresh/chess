# ♞ Gambit — Chess for Beginners

A polished, friendly chess game that runs entirely in the browser. Play against **Pip**, a beginner-level bot with a personality, while a built-in **coach** rates your moves, warns you about loose pieces and offers hints.

**▶ Play it:** https://nagarsuresh.github.io/chess/

No frameworks, no build step, no dependencies: just HTML5, CSS and vanilla JavaScript.

## Features

**Gameplay**
- Complete chess rules: castling, en passant, promotion (with a piece picker), check, checkmate, stalemate, threefold repetition, the 50-move rule and insufficient material
- Drag-and-drop or tap-to-move, with smooth animations for moves, captures and promotions
- Play as White, Black or a random side; flip the board at any time
- Undo (take back) and resign
- Your game is saved automatically and restored when you come back

**Beginner-friendly coaching**
- **Pip, the beginner bot**: looks two moves ahead, grabs loose pieces and spots mate in one, but makes human-like slips. Pip reacts to the game in speech bubbles.
- **Move feedback**: every move you make is rated *Best, Excellent, Good, Book, Inaccuracy, Mistake* or *Blunder*, with the better alternative shown
- **Danger alerts**: pieces of yours that can be captured glow red, and the coach tells you which ones
- **Hints**: the coach draws an arrow for a strong move (L-shaped for knights)
- **Opening explorer**: names the opening as you play it (Italian Game, Sicilian Defense, Queen's Gambit and more)
- **Evaluation bar**: shows who is ahead at a glance
- **Game summary**: accuracy, move-quality breakdown and hints used, plus confetti when you win
- **Game review**: step through every move with ← → and see how each one was rated

**Design**
- Original SVG piece set, four board themes (Walnut, Slate, Sage, Midnight) and dark or light appearance
- Synthesized sound effects (Web Audio API, no audio files) and an HTML5 canvas confetti celebration
- Responsive layout for desktop, tablet and phone; respects *reduced motion*
- Keyboard shortcuts: `←` `→` review · `H` hint · `U` undo · `F` flip · `N` new game · `M` mute

## Run locally

It's a static site. Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8000
```

Then visit http://localhost:8000. Served over HTTP, the engine thinks in a Web Worker. When opened as a file it falls back to the main thread automatically.

## Tests

The rules engine is checked against the standard *perft* reference counts (six positions, including castling, en passant and promotion edge cases) plus SAN, draw and checkmate scenarios:

```bash
node tests/engine.test.js
```

## Project structure

```
index.html          App shell, icons and dialogs
css/style.css       Themes, layout, animations, responsive rules
js/engine.js        Chess rules: move generation, SAN, FEN, game status
js/ai.js            Evaluation, search, Pip's move choice, coach analysis
js/worker.js        Web Worker wrapper so thinking never blocks the UI
js/app.js           UI controller: board, interaction, coach, review, persistence
js/pieces.js        Original SVG piece set
js/openings.js      Opening names
js/audio.js         Web Audio sound design
js/confetti.js      Canvas confetti
tests/              Node test suite for the engine
```

## Deploying to GitHub Pages

The site is served straight from the `main` branch root (`.nojekyll` is included). In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then pick `main` and `/ (root)`.
