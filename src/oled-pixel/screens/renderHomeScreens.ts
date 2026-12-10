import { formatDecimal, formatTime } from '../../components/oled/format';
import type { MachineState } from '../../engine/types';
import type { PixelGfx, PixelIconName } from '../contracts';

const HOME_TILES = [
  { label: 'ESPRESSO', icon: 'cup-single' },
  { label: 'DOUBLE', icon: 'cup-double' },
  { label: 'STEAM', icon: 'steam' },
  { label: 'FLUSH', icon: 'flush' },
  { label: 'SETTINGS', icon: 'gear' },
] as const;

const INSTRUCTIONS = [
  { kind: 'turn', action: 'TURN', detail: 'NAVIGATE' },
  { kind: 'press', action: 'PRESS', detail: 'SELECT' },
  { kind: 'hold', action: 'HOLD', detail: 'HOME' },
] as const;

export function renderHomeScreen(gfx: PixelGfx, state: MachineState): void {
  gfx.clear(false);

  const brewReady = state.boilerPhase === 'ready-brew';
  const cooling = state.boilerPhase === 'cooling-brew';
  const heating = state.boilerPhase === 'heating-brew';

  HOME_TILES.forEach((tile, index) => {
    const enabled = tile.label === 'SETTINGS' || brewReady || (tile.label === 'FLUSH' && cooling);
    drawHomeTile(gfx, tile.icon, tile.label, index, enabled, state.focusIndex === index, state.descaleDue);
  });

  if (heating || cooling) drawThermalStrip(gfx, state, cooling);

  if (state.descaleDue) {
    drawDescaleAlert(gfx, state.focusIndex === 5);
  } else if (brewReady) {
    gfx.drawDottedHLine(16, 190, 448, 2, true);
    drawHomeContext(gfx, state);
  }
}

export function renderOnboardingScreen(gfx: PixelGfx, state: MachineState): void {
  gfx.clear(false);

  gfx.drawText(240, 42, 'ROTARY CONTROL', {
    font: '8x12',
    align: 'center',
    letterSpacing: 1,
    maxWidth: 240,
  });

  INSTRUCTIONS.forEach((instruction, index) => {
    const centerX = 16 + index * 152 + 72;
    drawInstructionGlyph(gfx, instruction.kind, centerX, 60);
    gfx.drawText(centerX, 106, instruction.action, {
      font: '8x12',
      align: 'center',
      letterSpacing: 1,
    });
    gfx.drawText(centerX, 126, instruction.detail, {
      font: '5x7',
      align: 'center',
      letterSpacing: 1,
    });
  });

  gfx.drawVLine(164, 64, 76, true);
  gfx.drawVLine(316, 64, 76, true);
  gfx.drawHLine(16, 154, 448, true);
  gfx.drawText(240, 163, 'EXPERIENCE MODE', {
    font: '8x12',
    align: 'center',
    letterSpacing: 1,
    maxWidth: 240,
  });

  drawModeCard(gfx, 16, 'SIMPLE', 'Amount & Temp', state.experienceMode === 'simple');
  drawModeCard(gfx, 246, 'PRO', 'Bar, Pre-Infusion & Telemetry', state.experienceMode === 'pro');

  gfx.drawText(240, 247, 'TURN TO SWITCH · PRESS TO START', {
    font: '5x7',
    align: 'center',
    letterSpacing: 1,
    maxWidth: 400,
  });
}

export function renderPlaceholderScreen(gfx: PixelGfx, state: MachineState): void {
  gfx.clear(false);

  gfx.strokeRect(16, 48, 448, 200, 2, true);
  gfx.drawText(240, 65, 'PHASE 1', {
    font: '5x7',
    align: 'center',
    letterSpacing: 2,
  });

  const screenName = state.screen.replaceAll('-', ' ').toUpperCase();
  gfx.drawText(240, 88, screenName, {
    font: '16x24',
    align: 'center',
    maxWidth: 400,
  });
  gfx.drawDottedHLine(48, 126, 384, 2, true);
  gfx.drawText(240, 142, `FOCUS INDEX: ${state.focusIndex}`, {
    font: '8x12',
    align: 'center',
    letterSpacing: 1,
  });
  gfx.drawText(240, 190, 'PHASE 1 PREVIEW · PRESS ESC / HOLD HOME', {
    font: '8x12',
    align: 'center',
    maxWidth: 400,
  });
}

function drawHomeTile(
  gfx: PixelGfx,
  icon: PixelIconName,
  label: string,
  index: number,
  enabled: boolean,
  focused: boolean,
  descaleDue: boolean,
): void {
  const x = 16 + index * 91;
  const y = 54;
  const contentOn = !(focused && enabled);

  if (enabled && focused) {
    gfx.fillRect(x, y, 84, 102, true);
  } else if (enabled) {
    gfx.fillDitherRect(x, y, 84, 102, '12%', true);
  } else {
    gfx.fillDitherRect(x, y, 84, 102, focused ? '25%' : '12%', true);
    gfx.strokeDashedRect(x, y, 84, 102, focused ? 4 : 3, 3, true);
  }

  if (focused) {
    if (enabled) {
      gfx.fillRect(x, y + 104, 84, 8, true);
    } else {
      gfx.fillDitherRect(x, y + 104, 84, 8, '12%', true);
      gfx.strokeRect(x, y + 104, 84, 8, 2, true);
    }
  } else if (enabled) {
    gfx.fillDitherRect(x, y + 104, 84, 8, '25%', true);
  } else {
    gfx.strokeDashedRect(x, y + 104, 84, 8, 3, 3, true);
  }

  gfx.drawIcon(icon, x + 27, y + 21, 30, contentOn);
  gfx.drawText(x + 42, y + 66, label, {
    font: '8x12',
    align: 'center',
    on: contentOn,
    maxWidth: 80,
  });

  if (label === 'SETTINGS' && descaleDue) {
    gfx.drawIcon('alert', x + 64, y + 8, 12, contentOn);
  }
}

function drawThermalStrip(gfx: PixelGfx, state: MachineState, cooling: boolean): void {
  const compact = !cooling || state.descaleDue;
  const y = compact ? 194 : 198;
  const height = compact ? 36 : 56;
  const progress = Math.min(1, Math.max(0, 1 - state.tempEtaS / Math.max(1, state.tempEtaTotalS)));
  const heading = `${cooling ? 'COOLING' : 'HEATING'} TO ${Math.round(state.targetTempC)}°C`;
  const etaText = `${formatTime(state.tempEtaS)} / ${formatTime(state.tempEtaTotalS)}`;
  const etaWidth = gfx.measureText(etaText, { font: '8x12' }).width;
  const etaX = 452 - 13 - 4 - etaWidth;

  gfx.fillDitherRect(16, y, 448, height, '12%', true);
  gfx.drawIcon(cooling ? 'thermometer-cool' : 'thermometer-heat', 28, y + 6, 18, true);
  gfx.drawText(52, y + 8, heading, {
    font: '8x12',
    maxWidth: etaX - 60,
  });
  gfx.drawIcon('hourglass', etaX, y + 8, 13, true);
  gfx.drawText(etaX + 17, y + 8, etaText, { font: '8x12' });
  gfx.drawProgressBar(28, y + (compact ? 25 : 30), 424, 4, progress, 'solid');

  if (!compact) {
    gfx.drawText(28, y + 39, 'FLUSH COOLS FASTER', {
      font: '5x7',
      letterSpacing: 1,
    });
  }
}

function drawHomeContext(gfx: PixelGfx, state: MachineState): void {
  const contextDrink = state.focusIndex === 0 ? 'espresso' : state.focusIndex === 1 ? 'double' : state.selectedDrink;
  const recipe = state.recipes[contextDrink];

  if (state.focusIndex === 0 || state.focusIndex === 1) {
    drawContextReadout(gfx, 112, 'scale', `${formatDecimal(recipe.yieldG)} g`);
    drawContextReadout(gfx, 240, 'gauge', `${formatDecimal(recipe.pressureBar)} bar`);
  }

  if (state.focusIndex <= 3) {
    const temperature = state.focusIndex === 2 ? '140.0 °C' : `${formatDecimal(recipe.tempC)} °C`;
    drawContextReadout(gfx, 368, 'thermometer', temperature);
  }
}

function drawContextReadout(gfx: PixelGfx, centerX: number, icon: PixelIconName, value: string): void {
  const valueWidth = gfx.measureText(value, { font: '8x12' }).width;
  const x = Math.round(centerX - (16 + 5 + valueWidth) / 2);
  gfx.drawIcon(icon, x, 222, 16, true);
  gfx.drawText(x + 21, 224, value, { font: '8x12' });
}

function drawDescaleAlert(gfx: PixelGfx, focused: boolean): void {
  const label = 'DESCALE DUE · BREW OK';
  const textWidth = gfx.measureText(label, { font: '8x12' }).width;
  const groupX = Math.round(240 - (13 + 7 + textWidth) / 2);

  if (focused) {
    gfx.fillRect(112, 236, 256, 26, true);
  } else {
    gfx.fillDitherRect(112, 236, 256, 26, '12%', true);
    gfx.strokeDashedRect(112, 236, 256, 26, 4, 3, true);
  }

  gfx.drawIcon('alert', groupX, 242, 13, !focused);
  gfx.drawText(groupX + 20, 243, label, { font: '8x12', on: !focused });
}

function drawInstructionGlyph(
  gfx: PixelGfx,
  kind: 'turn' | 'press' | 'hold',
  cx: number,
  y: number,
): void {
  const cy = y + 20;

  if (kind === 'turn') {
    gfx.drawCircle(cx, cy, 8, true);
    gfx.drawVLine(cx, cy - 11, 4, true);
    gfx.drawArc(cx, cy, 14, -62, 62, 1, true);
    gfx.drawLine(cx - 15, cy - 8, cx - 13, cy - 4, true);
    gfx.drawLine(cx - 13, cy - 4, cx - 9, cy - 6, true);
    gfx.drawLine(cx + 15, cy - 8, cx + 13, cy - 4, true);
    gfx.drawLine(cx + 13, cy - 4, cx + 9, cy - 6, true);
    return;
  }

  if (kind === 'press') {
    gfx.strokeRect(cx - 9, y + 22, 18, 8, 1, true);
    gfx.drawHLine(cx - 12, y + 33, 24, true);
    gfx.drawVLine(cx, y + 7, 11, true);
    gfx.drawLine(cx - 4, y + 14, cx, y + 18, true);
    gfx.drawLine(cx, y + 18, cx + 4, y + 14, true);
    return;
  }

  for (let degree = 0; degree < 360; degree += 12) {
    gfx.drawArc(cx, cy, 12, degree, degree + 4, 1, true);
  }
  gfx.drawArc(cx, cy, 12, 0, 300, 2, true);
  gfx.fillCircle(cx, cy, 2, true);
}

function drawModeCard(
  gfx: PixelGfx,
  x: number,
  label: string,
  detail: string,
  selected: boolean,
): void {
  if (selected) {
    gfx.fillRect(x, 182, 218, 52, true);
  } else {
    gfx.fillDitherRect(x, 182, 218, 52, '12%', true);
    gfx.strokeRect(x, 182, 218, 52, 1, true);
  }

  gfx.drawText(x + 109, 195, label, {
    font: '8x12',
    align: 'center',
    on: !selected,
    letterSpacing: 1,
  });
  gfx.drawText(x + 109, 216, detail, {
    font: '5x7',
    align: 'center',
    on: !selected,
    maxWidth: 202,
  });
}
