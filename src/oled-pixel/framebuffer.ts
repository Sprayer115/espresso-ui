import { OLED_HEIGHT, OLED_WIDTH, type DitherPattern } from './contracts';

const BAYER_4X4 = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
] as const;

const positiveModulo = (value: number, divisor: number): number =>
  ((value % divisor) + divisor) % divisor;

const normalizedDegrees = (degrees: number): number => positiveModulo(degrees, 360);

function roundedContains(
  px: number,
  py: number,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): boolean {
  if (w <= 0 || h <= 0 || px < x || py < y || px >= x + w || py >= y + h) return false;
  const r = Math.max(0, Math.min(radius, Math.floor(Math.min(w, h) / 2)));
  if (r === 0) return true;

  const nearestX = Math.max(x + r, Math.min(px, x + w - r));
  const nearestY = Math.max(y + r, Math.min(py, y + h - r));
  const dx = px - nearestX;
  const dy = py - nearestY;
  return dx * dx + dy * dy <= r * r;
}

/** A fixed-size, strictly binary OLED framebuffer. All drawing is integer-only. */
export class PixelBuffer {
  readonly width = OLED_WIDTH;
  readonly height = OLED_HEIGHT;
  readonly pixels = new Uint8Array(OLED_WIDTH * OLED_HEIGHT);

  clear(on = false): void {
    this.pixels.fill(on ? 1 : 0);
  }

  setPixel(x: number, y: number, on = true): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return;
    this.pixels[py * this.width + px] = on ? 1 : 0;
  }

  getPixel(x: number, y: number): 0 | 1 {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) return 0;
    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return 0;
    return this.pixels[py * this.width + px] === 1 ? 1 : 0;
  }

  fillRect(x: number, y: number, w: number, h: number, on = true): void {
    const left = Math.max(0, Math.floor(x));
    const top = Math.max(0, Math.floor(y));
    const right = Math.min(this.width, Math.floor(x + w));
    const bottom = Math.min(this.height, Math.floor(y + h));
    if (right <= left || bottom <= top) return;

    const value = on ? 1 : 0;
    for (let py = top; py < bottom; py += 1) {
      this.pixels.fill(value, py * this.width + left, py * this.width + right);
    }
  }

  fillDitherRect(
    x: number,
    y: number,
    w: number,
    h: number,
    pattern: DitherPattern,
    on = true,
  ): void {
    const left = Math.max(0, Math.floor(x));
    const top = Math.max(0, Math.floor(y));
    const right = Math.min(this.width, Math.floor(x + w));
    const bottom = Math.min(this.height, Math.floor(y + h));

    for (let py = top; py < bottom; py += 1) {
      for (let px = left; px < right; px += 1) {
        const bayer = BAYER_4X4[positiveModulo(py, 4) * 4 + positiveModulo(px, 4)];
        let lit: boolean;
        switch (pattern) {
          case '50%':
            lit = bayer < 8;
            break;
          case '25%':
            lit = bayer < 4;
            break;
          case '12%':
            lit = bayer < 2;
            break;
          case '75%':
            lit = bayer < 12;
            break;
          case 'diagonal':
            lit = positiveModulo(px + py, 4) === 0;
            break;
          case 'horiz':
            lit = positiveModulo(py, 2) === 0;
            break;
        }
        if (lit) this.pixels[py * this.width + px] = on ? 1 : 0;
      }
    }
  }

  strokeRect(x: number, y: number, w: number, h: number, thickness = 1, on = true): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    const pw = Math.floor(w);
    const ph = Math.floor(h);
    const t = Math.max(0, Math.floor(thickness));
    if (pw <= 0 || ph <= 0 || t === 0) return;

    this.fillRect(px, py, pw, Math.min(t, ph), on);
    this.fillRect(px, py + ph - Math.min(t, ph), pw, Math.min(t, ph), on);
    this.fillRect(px, py, Math.min(t, pw), ph, on);
    this.fillRect(px + pw - Math.min(t, pw), py, Math.min(t, pw), ph, on);
  }

  strokeDashedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    dash = 4,
    gap = 2,
    on = true,
  ): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    const pw = Math.floor(w);
    const ph = Math.floor(h);
    const dashLength = Math.floor(dash);
    const gapLength = Math.max(0, Math.floor(gap));
    if (pw <= 0 || ph <= 0 || dashLength <= 0) return;
    if (pw === 1 || ph === 1) {
      this.strokeRect(px, py, pw, ph, 1, on);
      return;
    }

    const period = dashLength + gapLength;
    const perimeter = 2 * pw + 2 * ph - 4;
    for (let step = 0; step < perimeter; step += 1) {
      if (step % period >= dashLength) continue;
      if (step < pw) {
        this.setPixel(px + step, py, on);
      } else if (step < pw + ph - 1) {
        this.setPixel(px + pw - 1, py + step - pw + 1, on);
      } else if (step < 2 * pw + ph - 2) {
        this.setPixel(px + pw - 2 - (step - (pw + ph - 1)), py + ph - 1, on);
      } else {
        this.setPixel(px, py + ph - 2 - (step - (2 * pw + ph - 2)), on);
      }
    }
  }

  fillRoundedRect(x: number, y: number, w: number, h: number, r: number, on = true): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    const pw = Math.floor(w);
    const ph = Math.floor(h);
    const radius = Math.max(0, Math.floor(r));
    for (let yy = 0; yy < ph; yy += 1) {
      for (let xx = 0; xx < pw; xx += 1) {
        if (roundedContains(xx + 0.5, yy + 0.5, 0, 0, pw, ph, radius)) {
          this.setPixel(px + xx, py + yy, on);
        }
      }
    }
  }

  strokeRoundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    thickness = 1,
    on = true,
  ): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    const pw = Math.floor(w);
    const ph = Math.floor(h);
    const radius = Math.max(0, Math.floor(r));
    const t = Math.max(0, Math.floor(thickness));
    if (t === 0) return;

    for (let yy = 0; yy < ph; yy += 1) {
      for (let xx = 0; xx < pw; xx += 1) {
        const outer = roundedContains(xx + 0.5, yy + 0.5, 0, 0, pw, ph, radius);
        const inner = roundedContains(
          xx + 0.5,
          yy + 0.5,
          t,
          t,
          pw - 2 * t,
          ph - 2 * t,
          Math.max(0, radius - t),
        );
        if (outer && !inner) this.setPixel(px + xx, py + yy, on);
      }
    }
  }

  drawHLine(x: number, y: number, len: number, on = true): void {
    this.fillRect(x, y, len, 1, on);
  }

  drawVLine(x: number, y: number, len: number, on = true): void {
    this.fillRect(x, y, 1, len, on);
  }

  drawDottedHLine(x: number, y: number, len: number, step = 2, on = true): void {
    const start = Math.floor(x);
    const py = Math.floor(y);
    const length = Math.max(0, Math.floor(len));
    const spacing = Math.max(1, Math.floor(step));
    for (let offset = 0; offset < length; offset += spacing) {
      this.setPixel(start + offset, py, on);
    }
  }

  drawLine(x0: number, y0: number, x1: number, y1: number, on = true): void {
    let x = Math.floor(x0);
    let y = Math.floor(y0);
    const endX = Math.floor(x1);
    const endY = Math.floor(y1);
    if (![x, y, endX, endY].every(Number.isFinite)) return;

    const dx = Math.abs(endX - x);
    const sx = x < endX ? 1 : -1;
    const dy = -Math.abs(endY - y);
    const sy = y < endY ? 1 : -1;
    let error = dx + dy;

    while (true) {
      this.setPixel(x, y, on);
      if (x === endX && y === endY) break;
      const doubled = 2 * error;
      if (doubled >= dy) {
        error += dy;
        x += sx;
      }
      if (doubled <= dx) {
        error += dx;
        y += sy;
      }
    }
  }

  drawCircle(cx: number, cy: number, r: number, on = true): void {
    const centerX = Math.floor(cx);
    const centerY = Math.floor(cy);
    const radius = Math.floor(r);
    if (radius < 0) return;
    if (radius === 0) {
      this.setPixel(centerX, centerY, on);
      return;
    }

    let x = radius;
    let y = 0;
    let error = 1 - radius;
    while (x >= y) {
      this.setPixel(centerX + x, centerY + y, on);
      this.setPixel(centerX + y, centerY + x, on);
      this.setPixel(centerX - y, centerY + x, on);
      this.setPixel(centerX - x, centerY + y, on);
      this.setPixel(centerX - x, centerY - y, on);
      this.setPixel(centerX - y, centerY - x, on);
      this.setPixel(centerX + y, centerY - x, on);
      this.setPixel(centerX + x, centerY - y, on);
      y += 1;
      if (error < 0) {
        error += 2 * y + 1;
      } else {
        x -= 1;
        error += 2 * (y - x) + 1;
      }
    }
  }

  fillCircle(cx: number, cy: number, r: number, on = true): void {
    const centerX = Math.floor(cx);
    const centerY = Math.floor(cy);
    const radius = Math.floor(r);
    if (radius < 0) return;
    for (let y = -radius; y <= radius; y += 1) {
      const halfWidth = Math.floor(Math.sqrt(radius * radius - y * y));
      this.drawHLine(centerX - halfWidth, centerY + y, halfWidth * 2 + 1, on);
    }
  }

  drawArc(
    cx: number,
    cy: number,
    r: number,
    startDeg: number,
    endDeg: number,
    thickness = 1,
    on = true,
  ): void {
    const centerX = Math.floor(cx);
    const centerY = Math.floor(cy);
    const radius = Math.floor(r);
    const t = Math.max(0, Math.floor(thickness));
    if (radius < 0 || t === 0 || !Number.isFinite(startDeg) || !Number.isFinite(endDeg)) return;

    const rawSweep = endDeg - startDeg;
    const start = normalizedDegrees(startDeg);
    const sweep = Math.abs(rawSweep) >= 360 ? 360 : positiveModulo(rawSweep, 360);
    if (sweep === 0) return;

    // Half-pixel angular steps keep narrow arcs and dashed gauges visible at small radii.
    const sweepRadians = (sweep * Math.PI) / 180;
    const steps = Math.max(1, Math.ceil(sweepRadians * Math.max(1, radius) * 2));
    for (let layer = 0; layer < t && layer <= radius; layer += 1) {
      const ringRadius = radius - layer;
      for (let step = 0; step <= steps; step += 1) {
        const angle = ((start + (sweep * step) / steps) * Math.PI) / 180;
        const x = centerX + Math.round(ringRadius * Math.sin(angle));
        const y = centerY - Math.round(ringRadius * Math.cos(angle));
        this.setPixel(x, y, on);
      }
    }
  }

  drawProgressBar(
    x: number,
    y: number,
    w: number,
    h: number,
    progress: number,
    style: 'solid' | 'striped' = 'solid',
  ): void {
    const px = Math.floor(x);
    const py = Math.floor(y);
    const pw = Math.floor(w);
    const ph = Math.floor(h);
    if (pw <= 0 || ph <= 0) return;
    this.strokeRect(px, py, pw, ph);

    const innerWidth = Math.max(0, pw - 2);
    const innerHeight = Math.max(0, ph - 2);
    const clamped = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
    const filledWidth = Math.floor(innerWidth * clamped);
    if (filledWidth === 0 || innerHeight === 0) return;
    if (style === 'striped') {
      this.fillDitherRect(px + 1, py + 1, filledWidth, innerHeight, 'diagonal');
    } else {
      this.fillRect(px + 1, py + 1, filledWidth, innerHeight);
    }
  }

  toImageData(
    target: ImageData,
    fg: readonly [number, number, number] = [255, 255, 255],
    bg: readonly [number, number, number] = [0, 0, 0],
  ): void {
    if (target.width !== this.width || target.height !== this.height) {
      throw new RangeError(`ImageData must be ${this.width}x${this.height}`);
    }

    for (let index = 0; index < this.pixels.length; index += 1) {
      const color = this.pixels[index] === 1 ? fg : bg;
      const offset = index * 4;
      target.data[offset] = color[0];
      target.data[offset + 1] = color[1];
      target.data[offset + 2] = color[2];
      target.data[offset + 3] = 255;
    }
  }
}
