# ONE MORE TURN

**A tiny game. A massive obsession.**

`ONE MORE TURN` is a minimal, responsive browser arcade survival game built with React 19, TypeScript, Vite, Tailwind CSS v4, HTML5 Canvas 2D, and the Web Audio API. You pilot a glowing orb inside a rotating geometric arena, collecting energy crystals while dodging telegraphed hazards—except every pickup subtly mutates the arena, and every 15 seconds a **Reality Shift** rewrites the rules.

## Screenshots

| Title Screen | Pause Overlay | Mobile Gameplay |
| :---: | :---: | :---: |
| ![Title Screen](docs/screenshots/title.png) | ![Pause Overlay](docs/screenshots/paused.png) | ![Mobile Gameplay](docs/screenshots/gameplay-mobile.png) |

## Features

- **Evolving Turn Mutations**: Every energy crystal collected chains a combo multiplier (up to `×6`) and mutates arena rotation, tempo, drift, or obstacle orbit patterns.
- **5 Reality Shifts (Every 15 Seconds)** with a 3-second warning countdown and brief transition protection so rule changes stay fair:
  - **Gravity Shift** — Directional pull drifts your orb across the arena.
  - **Mirror World** — Movement controls invert until the next shift.
  - **Chaos Mode** — Obstacles accelerate sharply while every point counts double.
  - **Slow Motion** — Time dilates for precision threading through dense patterns.
  - **Color Shift** — Smoothly transitions the world palette, reverses spin, and drops a bonus energy triad.
- **4 Telegraphed Obstacle Archetypes**: Orbiting Sweepers, sightline-aimed Lancers, expanding Pulse Mines, and intercepting Seekers—scaled proportionally to arena size.
- **Tactile Game Feel**: Delta-time simulation with clamped frame steps, hitstop freeze frames, trauma-squared camera shake, pooled particles and orb trails, and procedural Web Audio synthesis with no external audio files.
- **Complete Arcade Shell**: Standard (`3 Shields`) and Sudden Death (`1-Hit`) difficulty modes, persistent local Top 10 Leaderboard, 10 unlockable Achievements, Settings (`localStorage`), and desktop + mobile touch controls.

## Controls

| Action | Desktop | Touch / Mobile |
| :--- | :--- | :--- |
| **Move** | `WASD` or `Arrow Keys` | Drag anywhere on screen |
| **Phase Dash** | `Space` or `Shift` | Tap the **Dash** button |
| **Pause / Resume** | `P` or `Escape` | Tap Pause icon |
| **Restart Run** | `R` | Tap Restart icon |
| **Mute Audio** | `M` | Tap Audio icon |

## Tech Stack

- **React 19 + TypeScript** — Modular UI shell, modals, and typed simulation modules
- **HTML5 Canvas 2D** — Delta-time arena rendering, pooled particles, and geometric collisions kept outside React render state
- **Web Audio API** — Procedural arcade chimes, telegraphs, and shift cues
- **Tailwind CSS v4** — Responsive HUD and modal styling
- **Vite** — Fast local development and production builds

## Project Structure

```text
├── docs/screenshots/       # Captured gameplay screenshots
├── src/
│   ├── game/
│   │   ├── GameEngine.ts       # Main Canvas2D loop, input hub, rendering
│   │   ├── ObstacleManager.ts  # 4 telegraphed obstacle archetypes & collisions
│   │   ├── ParticleSystem.ts   # Pooled particles, shock-rings & orb trail
│   │   ├── RealityShift.ts     # 15s shift cycle, palette blending & mutations
│   │   ├── SoundEngine.ts      # Procedural Web Audio synthesizer
│   │   ├── palettes.ts         # 5 curated arena color themes
│   │   ├── rules.ts            # Pure scoring, difficulty, grace & collision math
│   │   ├── rules.test.ts       # Node unit tests for core rules & edge cases
│   │   ├── storage.ts          # localStorage persistence
│   │   └── types.ts            # Shared TypeScript interfaces
│   ├── components/
│   │   ├── TitleOverlay.tsx
│   │   ├── GameHUD.tsx
│   │   ├── PauseModal.tsx
│   │   ├── GameOverModal.tsx
│   │   ├── HowToPlayModal.tsx
│   │   ├── LeaderboardModal.tsx
│   │   ├── AchievementsModal.tsx
│   │   └── SettingsModal.tsx
│   └── App.tsx
└── package.json
```

## Local Setup

```bash
# Install dependencies
npm install

# Start development server (http://localhost:3000)
npm run dev

# Run pure-logic unit tests
npm test

# Type-check with TypeScript
npm run lint

# Build for production
npm run build
```

## Deployment

`ONE MORE TURN` is a static Vite single-page application that builds to `dist/` with no backend required.

### Vercel
1. Import the repository into Vercel.
2. Framework preset: **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
3. Deploy.

### Netlify
1. Connect the repository in Netlify.
2. Set `Build command` to `npm run build` and `Publish directory` to `dist`.
3. Deploy.

### GitHub Pages
1. Run `npm run build` (configure `base: './'` in `vite.config.ts` if hosting under a repository subpath).
2. Publish the `dist/` directory using GitHub Actions (`actions/deploy-pages`) or `gh-pages`.

## Future Improvements

- Cloud-synced global leaderboard and daily seeded runs
- Unlockable arena skins tied to Achievements
- Gamepad API controller support
