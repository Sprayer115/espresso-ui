import type { PixelGfx } from './contracts';

const CENTER_X = 240;
const CENTER_Y = 136;
const RADIUS = 42;
const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const;

export function renderHoldHome(gfx: PixelGfx, progress: number, visible: boolean, cancelled = false): void {
  if (!visible) return;

  const boundedProgress = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;

  // Keep one underlying pixel in eight, matching the darkened reference overlay.
  for (let y = 0; y < gfx.height; y += 1) {
    for (let x = 0; x < gfx.width; x += 1) {
      if (BAYER_4X4[(y % 4) * 4 + (x % 4)] >= 2) gfx.setPixel(x, y, false);
    }
  }

  gfx.fillCircle(CENTER_X, CENTER_Y, 46, false);
  gfx.fillRect(CENTER_X - 42, 184, 84, 20, false);
  drawDashedCircle(gfx, CENTER_X, CENTER_Y, RADIUS);

  if (boundedProgress > 0) {
    gfx.drawArc(CENTER_X, CENTER_Y, RADIUS, 0, boundedProgress * 360, 3, true);
  }

  gfx.drawIcon('home', CENTER_X - 14, CENTER_Y - 14, 28, true);
  gfx.drawText(CENTER_X, 188, 'HOME', {
    font: '8x12',
    align: 'center',
    letterSpacing: 1,
  });

  // Cancellation unwinds through progress; it does not need a separate raster state.
  void cancelled;
}

function drawDashedCircle(gfx: PixelGfx, cx: number, cy: number, radius: number): void {
  for (let degree = 0; degree < 360; degree += 6) {
    gfx.drawArc(cx, cy, radius, degree, degree + 2, 2, true);
  }
}
