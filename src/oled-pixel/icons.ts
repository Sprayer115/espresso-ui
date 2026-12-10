import type { PixelGfx, PixelIconName, PixelIllustrationKind } from './contracts';
import type { PixelBuffer } from './framebuffer';

type Point = readonly [number, number];

/** Integer-only vector-to-pixel painter. Coordinates are snapped before rasterization. */
class IconPainter {
  private readonly thickness: number;

  constructor(
    private readonly fb: PixelBuffer | PixelGfx,
    private readonly x: number,
    private readonly y: number,
    private readonly size: number,
    private readonly on: boolean,
    private readonly grid = 24,
  ) {
    this.thickness = Math.max(1, Math.round(size / grid));
  }

  private px(value: number): number {
    return this.x + Math.round((value * (this.size - 1)) / (this.grid - 1));
  }

  private py(value: number): number {
    return this.y + Math.round((value * (this.size - 1)) / (this.grid - 1));
  }

  private length(value: number): number {
    return Math.max(1, Math.round((value * this.size) / this.grid));
  }

  line(x0: number, y0: number, x1: number, y1: number): void {
    const startX = this.px(x0);
    const startY = this.py(y0);
    const endX = this.px(x1);
    const endY = this.py(y1);
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.hypot(dx, dy);
    const normalX = length === 0 ? 0 : -dy / length;
    const normalY = length === 0 ? 0 : dx / length;

    for (let index = 0; index < this.thickness; index += 1) {
      const offset = index - Math.floor((this.thickness - 1) / 2);
      const offsetX = Math.round(normalX * offset);
      const offsetY = Math.round(normalY * offset);
      this.fb.drawLine(
        startX + offsetX,
        startY + offsetY,
        endX + offsetX,
        endY + offsetY,
        this.on,
      );
    }
  }

  poly(points: readonly Point[], close = false): void {
    for (let index = 1; index < points.length; index += 1) {
      this.line(...points[index - 1], ...points[index]);
    }
    if (close && points.length > 2) this.line(...points[points.length - 1], ...points[0]);
  }

  fillPoly(points: readonly Point[]): void {
    const vertices = points.map(([px, py]) => [this.px(px), this.py(py)] as const);
    if (vertices.length < 3) return;
    const minY = Math.min(...vertices.map((point) => point[1]));
    const maxY = Math.max(...vertices.map((point) => point[1]));

    for (let py = minY; py <= maxY; py += 1) {
      const scanY = py + 0.5;
      const intersections: number[] = [];
      for (let index = 0; index < vertices.length; index += 1) {
        const a = vertices[index];
        const b = vertices[(index + 1) % vertices.length];
        if ((a[1] <= scanY && b[1] > scanY) || (b[1] <= scanY && a[1] > scanY)) {
          intersections.push(a[0] + ((scanY - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
        }
      }
      intersections.sort((a, b) => a - b);
      for (let index = 0; index + 1 < intersections.length; index += 2) {
        const left = Math.ceil(intersections[index] - 0.5);
        const right = Math.floor(intersections[index + 1] - 0.5);
        if (right >= left) this.fb.drawHLine(left, py, right - left + 1, this.on);
      }
    }
    this.poly(points, true);
  }

  rect(x: number, y: number, w: number, h: number): void {
    this.fb.strokeRect(this.px(x), this.py(y), this.length(w), this.length(h), this.thickness, this.on);
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    this.fb.fillRect(this.px(x), this.py(y), this.length(w), this.length(h), this.on);
  }

  circle(cx: number, cy: number, r: number): void {
    this.fb.drawCircle(this.px(cx), this.py(cy), this.length(r), this.on);
  }

  fillCircle(cx: number, cy: number, r: number): void {
    this.fb.fillCircle(this.px(cx), this.py(cy), this.length(r), this.on);
  }

  arc(cx: number, cy: number, r: number, start: number, end: number): void {
    this.fb.drawArc(this.px(cx), this.py(cy), this.length(r), start, end, this.thickness, this.on);
  }
}

type IconDraw = (p: IconPainter) => void;

const ICONS: Readonly<Record<PixelIconName, IconDraw>> = {
  'cup-single': (p) => {
    p.poly([[4, 9], [16, 9], [16, 14], [14, 18], [6, 18], [4, 14]], true);
    p.arc(16, 13, 3, 0, 180);
    p.line(3, 21, 18, 21);
  },
  'cup-double': (p) => {
    p.poly([[2, 9], [11, 9], [11, 13], [9, 17], [4, 17], [2, 13]], true);
    p.poly([[13, 9], [22, 9], [22, 13], [20, 17], [15, 17], [13, 13]], true);
    p.line(1, 20, 11, 20);
    p.line(13, 20, 23, 20);
  },
  steam: (p) => {
    for (const x of [6, 12, 18]) {
      p.poly([[x + 1, 21], [x - 1, 18], [x + 1, 15], [x - 1, 12], [x + 1, 9], [x - 1, 6], [x, 3]]);
    }
  },
  gear: (p) => {
    p.circle(12, 12, 7);
    p.circle(12, 12, 3);
    for (const [x0, y0, x1, y1] of [
      [12, 2, 12, 5], [12, 19, 12, 22], [2, 12, 5, 12], [19, 12, 22, 12],
      [5, 5, 7, 7], [17, 17, 19, 19], [19, 5, 17, 7], [7, 17, 5, 19],
    ] as const) p.line(x0, y0, x1, y1);
  },
  'arrow-left': (p) => {
    p.line(3, 12, 21, 12);
    p.poly([[10, 5], [3, 12], [10, 19]]);
  },
  play: (p) => p.fillPoly([[8, 5], [19, 12], [8, 19]]),
  stop: (p) => p.fillRect(6, 6, 12, 12),
  check: (p) => p.poly([[4, 12], [9, 17], [20, 6]]),
  x: (p) => {
    p.line(6, 6, 18, 18);
    p.line(18, 6, 6, 18);
  },
  lock: (p) => {
    p.rect(5, 10, 14, 11);
    p.arc(12, 10, 4, 270, 90);
    p.line(12, 14, 12, 17);
  },
  repeat: (p) => {
    p.arc(12, 12, 8, 300, 150);
    p.arc(12, 12, 8, 120, 330);
    p.poly([[3, 3], [3, 8], [8, 8]]);
    p.poly([[21, 21], [21, 16], [16, 16]]);
  },
  droplet: (p) => {
    p.poly([[12, 3], [6, 12], [6, 16], [8, 20], [12, 21], [16, 20], [18, 16], [18, 12]], true);
  },
  thermometer: (p) => {
    p.arc(12, 6, 3, 270, 90);
    p.line(9, 6, 9, 15);
    p.line(15, 6, 15, 15);
    p.circle(12, 18, 4);
    p.line(12, 9, 12, 18);
    p.fillCircle(12, 18, 1);
  },
  scale: (p) => {
    p.rect(3, 4, 18, 16);
    p.line(8, 4, 8, 3);
    p.line(8, 3, 16, 3);
    p.line(16, 3, 16, 4);
    p.line(8, 8, 16, 8);
    p.line(7, 16, 17, 16);
  },
  gauge: (p) => {
    p.arc(12, 15, 9, 270, 90);
    p.line(4, 17, 20, 17);
    p.line(12, 14, 16, 9);
    p.line(7, 13, 8, 14);
    p.line(12, 6, 12, 8);
    p.line(17, 13, 16, 14);
    p.fillCircle(12, 14, 1);
  },
  descale: (p) => {
    p.poly([[9, 3], [4, 11], [4, 15], [6, 18], [9, 19], [12, 18], [14, 15], [14, 11]], true);
    p.circle(19, 8, 1);
    p.circle(18, 14, 1);
    p.fillCircle(20, 19, 1);
  },
  backflush: (p) => {
    p.line(8, 3, 8, 10);
    p.line(16, 3, 16, 10);
    p.rect(5, 10, 14, 4);
    p.line(8, 14, 8, 17);
    p.line(16, 14, 16, 17);
    p.rect(7, 17, 10, 4);
    p.line(4, 21, 20, 21);
    p.line(3, 5, 5, 3);
    p.line(21, 5, 19, 3);
  },
  'tank-empty': (p) => {
    p.poly([[6, 3], [15, 3], [15, 6], [17, 6], [17, 21], [5, 21], [5, 6], [6, 6]], true);
    p.line(8, 6, 14, 6);
    p.line(17, 9, 19, 9);
    p.line(19, 9, 19, 17);
    p.line(19, 17, 17, 17);
    p.line(8, 13, 13, 18);
    p.line(13, 13, 8, 18);
  },
  sound: (p) => {
    p.fillPoly([[4, 9], [8, 9], [13, 5], [13, 19], [8, 15], [4, 15]]);
    p.arc(13, 12, 4, 30, 150);
    p.arc(13, 12, 7, 30, 150);
  },
  'dial-in': (p) => {
    p.circle(12, 12, 8);
    p.circle(12, 12, 3);
    p.line(12, 2, 12, 5);
    p.line(12, 19, 12, 22);
    p.line(2, 12, 5, 12);
    p.line(19, 12, 22, 12);
  },
  wrench: (p) => {
    p.poly([[15, 4], [12, 5], [10, 8], [10, 12], [3, 18], [6, 21], [13, 14], [17, 14], [20, 11], [21, 7], [17, 11], [14, 10], [13, 7]], true);
  },
  alert: (p) => {
    p.poly([[12, 3], [22, 20], [2, 20]], true);
    p.line(12, 9, 12, 14);
    p.fillCircle(12, 17, 1);
  },
  clock: (p) => {
    p.circle(12, 12, 9);
    p.line(12, 6, 12, 12);
    p.line(12, 12, 16, 14);
  },
  power: (p) => {
    p.line(12, 3, 12, 11);
    p.arc(12, 13, 8, 45, 315);
  },
  flush: (p) => {
    p.rect(5, 4, 14, 3);
    for (const x of [8, 12, 16]) {
      p.line(x, 7, x, 10);
      p.line(x, 14, x, 19);
    }
  },
  'thermometer-heat': (p) => {
    p.arc(8, 6, 2, 270, 90);
    p.line(6, 6, 6, 14);
    p.line(10, 6, 10, 14);
    p.circle(8, 17, 4);
    p.line(8, 9, 8, 17);
    p.line(17, 18, 17, 6);
    p.poly([[14, 9], [17, 6], [20, 9]]);
  },
  'thermometer-cool': (p) => {
    p.arc(8, 6, 2, 270, 90);
    p.line(6, 6, 6, 14);
    p.line(10, 6, 10, 14);
    p.circle(8, 17, 4);
    p.line(8, 9, 8, 17);
    p.line(17, 6, 17, 18);
    p.poly([[14, 15], [17, 18], [20, 15]]);
  },
  hourglass: (p) => {
    p.line(6, 3, 18, 3);
    p.line(6, 21, 18, 21);
    p.poly([[8, 3], [8, 7], [11, 11], [11, 13], [8, 17], [8, 21]]);
    p.poly([[16, 3], [16, 7], [13, 11], [13, 13], [16, 17], [16, 21]]);
  },
  home: (p) => {
    p.poly([[3, 11], [12, 3], [21, 11]]);
    p.poly([[6, 9], [6, 21], [18, 21], [18, 9]]);
    p.rect(10, 14, 5, 7);
  },
  mode: (p) => {
    p.line(4, 8, 20, 8);
    p.line(4, 16, 20, 16);
    p.circle(9, 8, 2);
    p.circle(15, 16, 2);
  },
};

export function drawPixelIcon(
  gfx: PixelBuffer | PixelGfx,
  name: PixelIconName,
  x: number,
  y: number,
  size: number,
  on = true,
): void {
  const pixelSize = Math.floor(size);
  if (!Number.isFinite(pixelSize) || pixelSize <= 0) return;
  const painter = new IconPainter(gfx, Math.floor(x), Math.floor(y), pixelSize, on);
  ICONS[name](painter);
}

export function drawPixelDescaleIllustration(
  gfx: PixelBuffer | PixelGfx,
  kind: PixelIllustrationKind,
  x: number,
  y: number,
  size = 72,
  on = true,
): void {
  const pixelSize = Math.floor(size);
  if (!Number.isFinite(pixelSize) || pixelSize <= 0) return;
  const p = new IconPainter(gfx, Math.floor(x), Math.floor(y), pixelSize, on, 72);

  if (kind === 'tank' || kind === 'rinse') {
    p.rect(18, 30, 27, 31);
    p.line(22, 30, 22, 22);
    p.line(22, 22, 41, 22);
    p.line(41, 22, 41, 30);
    p.line(12, 61, 52, 61);
    if (kind === 'tank') {
      p.line(49, 22, 59, 22);
      p.line(59, 22, 59, 51);
      p.line(59, 51, 49, 51);
      p.rect(25, 15, 13, 12);
      p.line(28, 11, 35, 11);
      p.poly([[53, 8], [48, 15], [48, 19], [51, 22], [55, 22], [58, 19], [58, 15]], true);
      p.line(25, 39, 38, 39);
      p.line(25, 45, 34, 45);
    } else {
      p.poly([[47, 13], [47, 30], [36, 30]]);
      p.rect(43, 9, 8, 4);
      p.line(28, 39, 35, 39);
      p.line(28, 45, 35, 45);
      p.line(36, 28, 36, 33);
      p.poly([[33, 30], [36, 33], [39, 30]]);
    }
  } else {
    p.rect(23, 9, 28, 8);
    p.line(28, 17, 28, 24);
    p.line(46, 17, 46, 24);
    p.line(36, 24, 36, 32);
    p.poly([[17, 46], [55, 46], [51, 63], [21, 63]], true);
    p.line(14, 63, 58, 63);
    p.line(31, 35, 41, 35);
    p.line(33, 39, 39, 39);
    if (kind === 'running') {
      p.line(36, 29, 36, 36);
      p.poly([[33, 33], [36, 36], [39, 33]]);
    }
  }
}
