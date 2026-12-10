import { clamp, formatInteger, formatTime } from '../components/oled/format';
import type { MachineState } from '../engine/types';
import type { PixelGfx } from './contracts';

const STATUS_DIVIDER_Y = 34;
const STATUS_BASELINE_Y = 11;
const STATUS_RIGHT = 464;
const ITEM_GAP = 8;

export function renderStatusBar(gfx: PixelGfx, state: MachineState): void {
  const { boilerPhase, currentTempC, tempEtaS, tempEtaTotalS } = state;
  const isHeating = boilerPhase === 'heating-brew' || boilerPhase === 'heating-steam';
  const isCooling = boilerPhase === 'cooling-brew';
  const isTransitioning = isHeating || isCooling;
  const isReady = boilerPhase === 'ready-brew' || boilerPhase === 'ready-steam' || boilerPhase === 'steaming';
  const progress = clamp(1 - tempEtaS / Math.max(1, tempEtaTotalS));

  gfx.fillRect(0, 0, gfx.width, STATUS_DIVIDER_Y, false);

  const waterIcon = state.waterPct <= 0 ? 'tank-empty' : 'droplet';
  const waterText = `${formatInteger(state.waterPct)}%`;
  gfx.drawIcon(waterIcon, 16, 7, 20, true);
  gfx.drawText(43, STATUS_BASELINE_Y, waterText, { font: '8x12' });

  if (state.descaleDue) {
    const waterWidth = gfx.measureText(waterText, { font: '8x12' }).width;
    const badgeX = 43 + waterWidth + 7;
    gfx.fillRect(badgeX, 10, 14, 14, true);
    gfx.drawIcon('alert', badgeX, 10, 14, false);
  }

  const temperatureText = `${formatInteger(currentTempC)} °C`;
  const temperatureWidth = gfx.measureText(temperatureText, { font: '8x12' }).width;
  const etaText = isTransitioning ? formatTime(tempEtaS) : '';
  const etaWidth = isTransitioning ? gfx.measureText(etaText, { font: '8x12' }).width : 0;
  const phaseWidth = isReady ? 5 : isTransitioning ? 7 : 0;

  let boilerWidth = phaseWidth + (phaseWidth > 0 ? ITEM_GAP : 0) + temperatureWidth;
  if (isTransitioning) {
    boilerWidth += ITEM_GAP + 40 + ITEM_GAP + 14 + 4 + etaWidth;
  }

  let x = STATUS_RIGHT - boilerWidth;
  if (isReady) {
    gfx.fillCircle(x + 2, 17, 2, true);
    x += 5 + ITEM_GAP;
  } else if (isTransitioning) {
    drawTemperatureArrow(gfx, x, 10, isHeating);
    x += 7 + ITEM_GAP;
  }

  gfx.drawText(x, STATUS_BASELINE_Y, temperatureText, { font: '8x12' });
  x += temperatureWidth;

  if (isTransitioning) {
    x += ITEM_GAP;
    gfx.drawProgressBar(x, 15, 40, 4, progress, 'solid');
    x += 40 + ITEM_GAP;
    gfx.drawIcon('hourglass', x, 10, 14, true);
    gfx.drawText(x + 18, STATUS_BASELINE_Y, etaText, { font: '8x12' });
  }

  gfx.drawHLine(0, STATUS_DIVIDER_Y, gfx.width, true);
}

function drawTemperatureArrow(gfx: PixelGfx, x: number, y: number, up: boolean): void {
  const stemX = x + 3;
  gfx.drawVLine(stemX, y, 13, true);
  if (up) {
    gfx.drawLine(x, y + 3, stemX, y, true);
    gfx.drawLine(stemX, y, x + 6, y + 3, true);
  } else {
    gfx.drawLine(x, y + 9, stemX, y + 12, true);
    gfx.drawLine(stemX, y + 12, x + 6, y + 9, true);
  }
}
