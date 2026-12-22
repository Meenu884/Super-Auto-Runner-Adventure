# Dream Big Run: Royal Chibi Platformer

Dream Big Run is a browser-based auto-runner platformer. The chibi heroine runs on her own through royal courtyards and moonlit palaces, and the player times jumps, twirls, slides, and wall kicks to collect coins, reach the Royal Crown Arch, and finish each course.

## Features

- **Auto-running gameplay** with jump, hold-for-higher-jump, mid-air twirl, slide/drop, and wall kick mechanics
- **Auto-vault** over low obstacles, with a timed tap for a higher boost
- **Course select** from the title screen, with a progress bar that tracks the run toward the crown
- **Collectibles:** gold coins for score and 5 Pink Star Coins per course
- **Power-ups:**
  - *Bunny Buddy*: magnet and shield
  - *Cool Shades*: speed dash and smash
- **Rescue Bubbles:** tap to pop a floating bubble and rejoin the run after a fall or bump
- **Persistent totals:** total coins and crowns are shown on the title screen
- **Pause menu** with sound effect and music toggles, plus Restart and Course Select options
- **Course Clear screen** showing score, coins, and Pink Coins collected

## Controls

| Action | Keyboard | Touch / Mouse |
|---|---|---|
| Jump | Space or ↑ | Tap or click, or the **Jump / Twirl** button |
| Higher jump | Hold Space or ↑ briefly | Hold tap briefly |
| Mid-air twirl | Jump again while airborne | Tap again while airborne |
| Auto-vault boost | Jump during a vault | Tap during a vault |
| Wall kick | Touch a palace wall mid-air, then jump | Touch a wall mid-air, then tap |
| Slide / drop | ↓ or S | **Slide** button |
| Pop Rescue Bubble | Jump or tap | Jump or tap |

Pause and the sound and music toggles are available from the on-screen HUD buttons.

## Project Structure

```
.
├── index.html                 # Main page: title screen, HUD, and dialogs
├── styles.css                 # Layout, theme, buttons, and dialog styles
├── src/
│   ├── audio.js               # Sound effects and background music
│   ├── levels.js              # Course layouts and definitions
│   ├── renderer.js            # Canvas drawing
│   └── game.js                # Game loop, input, physics, and state
├── f0240cc5-c73a-449b-a9ba-aa491d1520df.webp   # Title hero image
└── 61023159-4f7c-4024-944b-8ed2354a9856.webp   # Course clear reaction sticker
```

The file roles under `src/` are inferred from their names. Keep every file in the same relative location as shown above, because `index.html` loads them by path.

## Running Locally

The game uses plain scripts and no build step.

**Option 1: Open directly.** Double-click `index.html` in a modern browser.

**Option 2: Serve the folder (recommended).** From the project root, run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Browser Support

Use a recent version of Chrome, Edge, Firefox, or Safari. The dialogs use the `closedby` attribute on `<dialog>`, which is newer. In older browsers, clicking outside a dialog may not close it, but the buttons inside still work.

## Accessibility

- The canvas has an `aria-label` that describes the controls.
- Dialogs use `aria-labelledby` and labelled icon buttons.
- A visually hidden `aria-live` region announces updates for screen readers.

## Customizing

- **Add or change courses:** edit `src/levels.js`.
- **Adjust look and feel:** edit `styles.css` for the UI and `src/renderer.js` for in-game drawing.
- **Tune sound:** edit `src/audio.js`.
