# Figma Implementation Spec — Single Knob Minimal (v7 Baseline + v6 Reference)

Derived from `figma-export/FIGMA_EXTRACTION.md`, `figma-export/raw/style-data-v6.json`, `figma-export/raw/metadata-hierarchy.md`, and visual inspection of `figma-export/screenshots/v6/` + `v7/`.

> Historical reference: this document retains some v6/v7 dimensions and visual states that differ from the current implementation (for example five Home tiles, separate ACT/SET rows, and no grind recording). Check `src/` and the current P2 verification package before using it as a build or test specification.

## 1. Hardware Device Geometry (DeviceFrame 656×328)
- **Chassis:** `656×328`, `border-radius: 24px`, fill `#dadada`, no text on housing.
- **OLED Display Slot:** `480×272` positioned at `(28, 28)`, sharp corners (`radius: 0`), pure black `#000000`.
- **Rotary Knob:** `92×92` ellipse at `(536, 118)` (center `(582, 164)`), fill `#1a1a1a`, stroke `2px #2e2e2e`.
  - **v7 Dial Ticks:** `80×80` centered ring inside knob (`minor` ticks `1.5px #8a8a8a`, `major` ticks `2px #bdbdbd` every 30° / 12-hour positions) that rotate smoothly with knob angle (`15°` per rotary detent).
  - **Press Physics:** `scale(0.955)` + compressed shadow during pointer/middle-click hold; circular hold-progress arc around rim on long-press (`>= 600ms`).

## 2. Shared OLED Components (480×272 Coordinate Space)
- **StatusBar (`480×36`):**
  - Left: Water droplet icon + percentage (`75%`, `12%`, or empty-tank icon `0%`) + optional maintenance badges (`wrench` + `alert` when `descaleDue`).
  - Right: Boiler state:
    - Ready Brew: `• 93 °C`
    - Heating Brew: `↑ 64 °C` + compact inline progress bar next to the temperature + `2:10` ETA (`#2e2e2e` 1px divider).
    - Cooling to Brew (post-steam or overheat): `↓ 118 °C` + compact inline progress bar next to the temperature + `0:50` ETA.
    - Heating Steam: `↑ 128 °C` + compact inline progress bar next to the temperature + `0:40` ETA.
    - Ready Steam: `• 140 °C`.
- **Home (`00` / `01` / `01b`):**
  - 4 Tiles (`106×140`, `radius: 8px`, `gap: 8px`, `x = 16, 130, 244, 358`, `y = 52`): `ESPRESSO`, `DOUBLE`, `STEAM`, `SETTINGS`.
  - Tile States: `default` (`#141414`), `focus` (`1.5px solid #ffffff` ring, white icon & label), `disabled` (dashed `1px #3a3a3a` when boiler not at brew temp; `SETTINGS` stays enabled), `badge` (`alert` triangle on `SETTINGS` when `descaleDue`).
  - Bottom Context Row (`y ≈ 215`): Shows active drink defaults (`36 g`, `9.0 bar`, `93.0 °C` or `18 g` when `ESPRESSO` focused) OR `⚠ DESCALE DUE` alert chip (`01b` v7 layout — interactive focusable item when `descaleDue` is active so users can inspect the signal in 1 click).
- **Drink Setup & Value Edit (`02a` / `02b` / `02c` / `03`):**
  - Header (`y=40`): `BackChip` (`32×32`, `radius: 8px`) + 24px drink icon + title (`ESPRESSO` or `DOUBLE ESPRESSO`).
  - 4 ValueRows (`448×32`, `radius: 8px`): `PRESSURE` (`bar`), `YIELD` (`g`), `TEMP` (`°C`), `PRE-INF` (`s`).
    - States: `muted` (`#8a8a8a`), `bright`, `focus` (`1.5px #ffffff` border), `edit` (`#ffffff` background, `#000000` text, `‹ value ›` chevrons + bottom range indicator bar).
  - `StartButton` (`448×44`, `y=212`, `radius: 8px`):
    - Initial focus lands on `START` when boiler is ready (`02a`) so **Home → Tile → START = 2 actions (R1.2)**.
    - Locked (`02c`) shows `🔒 2:10` if boiler is still heating/cooling; its progress is shown only in the shared status bar.
- **Brew Live & Done (`04` / `04b`):**
  - `BackChip` (`■` stop icon) focused so 1 click aborts/stops early.
  - Center `64px` Medium tabular timer (`0:18`) + `/0:28` target (`#8a8a8a`).
  - ProgressBar (`448×6`, `radius: 3px`) + 3 live `MetricCell` readouts (`24.3 g /36 g`, `8.8 bar /9.0`, `93.1 °C`).
  - `04b` Done state adds checkmark `✓` at `(440, 182)` before transitioning to `08`/`08b`.
- **Shot Result (`08` / `08b`):**
  - 4 metric columns (`TIME`, `YIELD`, `PRESSURE`, `TEMP`) with actual value, `/target` + tolerance dot (`•` filled white = within target, `○` hollow = outside target), and when `dialInEnabled`: `PREV` value + `↑`/`↓` delta arrow (`08b`).
  - Separate `ACT` and `SET` rows; no grind display or grind-recording control. Bottom buttons `✓ DONE` and `↻ ADJUST` (`220×44`, `radius: 8px`).
- **Steam (`05a` / `05b` / `05c`):**
  - `BackChip` (`←`), centered `64×64` steam-wisp icon, v7 status label (`HEATING UP`, `STEAM READY`, `STEAMING`), and runtime timer (`0:12` in `05c`). Heating progress appears only in the shared status bar.
  - Single press on `STEAM READY` starts steaming; single press while `STEAMING` stops steaming (`R2.4`).
- **Settings (`07`) & Dial-In / Under Dev:**
  - `DESCALE` (`⚠ DUE` or `OK`), `BACKFLUSH` (`5 d` → `Under development` screen), `DIAL-IN` (Pill `ON`/`OFF` + bean-profile selection and reversible recipe adjustment), `SOUND` (Pill `ON`/`OFF` synced to Web Audio haptics).
- **Signal & Descale Wizard (`06`, `09a`–`09e`, `09-cancel`, `10`, `10b`):**
  - `06` `DESCALE DUE`: `4 STEPS · ~20 MIN` + clear non-blocking status (`Brewing still possible · Action recommended`), `LATER` / `START`.
  - `09a`–`09d`: `StepDots` (4 steps), `72×72` outline illustration, instruction headline (`ADD DESCALER TO TANK`, `PLACE CONTAINER`, `12:40` running countdown + `X` cancel chip, `RINSE & REFILL TANK`), `CONTINUE` button.
  - `09e`: Checkmark + `DESCALING COMPLETE` + `✓ DONE` (`Ready to brew again`).
  - `09-cancel`: `CANCEL? / DESCALING IS NOT FINISHED` (`CONTINUE` / `CANCEL`).
  - `10` `REFILL WATER` & `10b` `SENSOR · E03 / CONTACT SERVICE`.
