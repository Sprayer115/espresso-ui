# Espresso UI Prototype

Interactive single-knob espresso-machine simulator for the **ITU BLG 551E** project. Built with React, TypeScript, Vite, and Tailwind CSS, it reproduces a monochrome **480 × 272 OLED** beside a physical rotary-knob control and includes a browser-based usability-test harness.

## Project overview

The simulator starts at room temperature (22 °C) and heats toward the 93 °C brew target. Explicit test scenarios remain available through Test Controls.

The simulator covers the four core task groups:

- **KT1 — Brew:** wake/setup flow, espresso and double-espresso recipes, temperature readiness and waiting states, live brewing, early stop, and shot results.
- **KT2 — Steam & cooldown:** steam heating and readiness, single-press start/stop steaming, and the return to brew temperature.
- **KT3 — Dial-in & bean log:** reversible recipe adjustments, bean presets, and comparisons with previous shots. Grind recording is deferred; the current UI does not display or record grind settings.
- **KT4 — Signals & descaling wizard:** water, temperature, descaling, and sensor signals, plus the four-step descaling workflow and cancellation/recovery states.

Features that are not implemented, such as **Backflush**, use the horizontal **Under Development** fallback screen rather than a dead end.

The interface runs as a local simulation; it does not connect to a physical machine.

## Controls

| Input | Action |
| --- | --- |
| Mouse wheel over the machine | Rotate the virtual knob |
| Drag around the knob (radial drag) | Rotate the virtual knob |
| Middle-click or press/click the knob | Select / confirm |
| Hold the knob for **≥ 0.9 seconds** | Return to the **HOME** screen (guarded flows keep their safeguards) |
| `Esc` or `Backspace` | Back / cancel |
| Arrow keys | Rotate / move focus; adjust values while editing |
| `Enter` or `Space` | Select / confirm |
| `T` | Open or close the **Test Controls** drawer |
| `M` | Mute or unmute Web Audio haptic feedback |

When Test Controls is open, `Esc` closes the drawer. Audio starts only after browser interaction, in accordance with browser autoplay rules.

## P2 Usability Test Harness

Open **Test Controls** with `T` or the button in the upper-right corner. The harness provides:

- **Eight scenario presets:** Ready (93 °C), Cold Heating (64 °C), Overheat (101 °C), Post-Steam (118 °C), Dial-In Result (19 s), Descale Due Alert, Empty Tank (0%), and Sensor Error (E03).
- A facilitator **stopwatch** with start/pause and reset controls.
- **Action, turn, and click telemetry** for the current trial.
- A **Copy trial summary** action containing the scenario, current screen, elapsed time, and telemetry.
- A **Refill 100%** shortcut for water-related test setups.

Loading a scenario creates a fresh machine state and resets the stopwatch. Resetting the trial also resets the telemetry counters.

## Local setup

Requirements: Node.js and pnpm.

```sh
pnpm install
pnpm dev
```

Vite prints the local development URL. To run the Playwright suite for the first time, install its Chromium browser if needed:

```sh
pnpm exec playwright install chromium
```

## Verification

```sh
# Type-check without emitting files
pnpm exec tsc --noEmit

# Run the unit/state-machine tests
pnpm test

# Type-check and create the production build
pnpm build

# Run the Playwright end-to-end tests
pnpm test:e2e
```

The end-to-end configuration serves the production build with `pnpm preview` at `http://127.0.0.1:4173`, so run `pnpm build` before `pnpm test:e2e`.

To run the complete verification sequence:

```sh
pnpm exec tsc --noEmit && pnpm test && pnpm build && pnpm test:e2e
```

Additional design and screen details are documented in [`docs/FIGMA_SPEC.md`](docs/FIGMA_SPEC.md).

## Deployment

Every push to `main` runs the GitHub Actions workflow in `.github/workflows/deploy-pages.yml`. It type-checks and builds the Vite app and publishes it to GitHub Pages:

- Current prototype (v3, P3 redesign): https://sprayer115.github.io/espresso-ui/
- 1-bit OLED version: https://sprayer115.github.io/espresso-ui/oled/
- Frozen P2 baseline (v2) for comparison: https://sprayer115.github.io/espresso-ui/p2/

The P2 baseline is a prebuilt archive in `public/p2/`; see [`docs/deployment/p2-archive.md`](docs/deployment/p2-archive.md).
