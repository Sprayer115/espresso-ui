import { describe, expect, it } from 'vitest';
import { OLED_HEIGHT, OLED_WIDTH, type DitherPattern } from './contracts';
import { drawPixelText, measurePixelText } from './fonts';
import { PixelBuffer } from './framebuffer';
import { createPixelGfx } from './gfx';

const countLit = (fb: { readonly pixels: Uint8Array }): number =>
  fb.pixels.reduce((count, pixel) => count + pixel, 0);

function expectBinary(fb: { readonly pixels: Uint8Array }): void {
  expect(fb.pixels.every((pixel) => pixel === 0 || pixel === 1)).toBe(true);
}

const ICON_NAMES = [
  'cup-single', 'cup-double', 'steam', 'gear', 'arrow-left', 'play', 'stop', 'check', 'x',
  'lock', 'repeat', 'droplet', 'thermometer', 'scale', 'gauge', 'descale', 'backflush',
  'tank-empty', 'sound', 'dial-in', 'wrench', 'alert', 'clock', 'power', 'flush',
  'thermometer-heat', 'thermometer-cool', 'hourglass', 'home', 'mode',
] as const;

describe('PixelBuffer', () => {
  it('allocates an initially black 480x272 binary framebuffer', () => {
    const fb = new PixelBuffer();
    expect(fb.width).toBe(OLED_WIDTH);
    expect(fb.height).toBe(OLED_HEIGHT);
    expect(fb.width).toBe(480);
    expect(fb.height).toBe(272);
    expect(fb.pixels).toBeInstanceOf(Uint8Array);
    expect(fb.pixels).toHaveLength(480 * 272);
    expect(countLit(fb)).toBe(0);

    fb.clear(true);
    expect(fb.pixels.every((pixel) => pixel === 1)).toBe(true);
    fb.clear();
    expect(fb.pixels.every((pixel) => pixel === 0)).toBe(true);
  });

  it('floors coordinates, clips pixels outside the display, and supports erasing', () => {
    const fb = new PixelBuffer();
    fb.setPixel(10.99, 20.99);
    expect(fb.getPixel(10, 20)).toBe(1);
    expect(fb.getPixel(10.1, 20.9)).toBe(1);
    fb.setPixel(10, 20, false);
    expect(fb.getPixel(10, 20)).toBe(0);

    for (const [x, y] of [[-1, 0], [0, -1], [480, 0], [0, 272], [NaN, 2]]) {
      fb.setPixel(x, y);
      expect(fb.getPixel(x, y)).toBe(0);
    }
    expect(countLit(fb)).toBe(0);
  });

  it('clips filled rectangles at every edge', () => {
    const fb = new PixelBuffer();
    fb.fillRect(-2, -2, 4, 4);
    expect(countLit(fb)).toBe(4);
    expect(fb.getPixel(0, 0)).toBe(1);
    expect(fb.getPixel(1, 1)).toBe(1);
    expect(fb.getPixel(2, 2)).toBe(0);

    fb.fillRect(478, 270, 8, 8);
    expect(countLit(fb)).toBe(8);
    fb.fillRect(0, 0, 1, 1, false);
    expect(fb.getPixel(0, 0)).toBe(0);
    expectBinary(fb);
  });

  it.each([
    ['50%', 32],
    ['25%', 16],
    ['12%', 8],
    ['75%', 48],
    ['diagonal', 16],
    ['horiz', 32],
  ] as Array<[DitherPattern, number]>)('renders the %s ordered dither at its expected density', (pattern, expected) => {
    const fb = new PixelBuffer();
    fb.fillDitherRect(0, 0, 8, 8, pattern);
    expect(countLit(fb)).toBe(expected);
    expectBinary(fb);
  });

  it('draws solid, dashed, and rounded rectangles without grayscale values', () => {
    const fb = new PixelBuffer();
    fb.strokeRect(1, 1, 12, 8);
    expect(fb.getPixel(1, 1)).toBe(1);
    expect(fb.getPixel(12, 8)).toBe(1);
    expect(fb.getPixel(5, 4)).toBe(0);

    fb.strokeDashedRect(20, 1, 16, 8, 3, 2);
    expect(fb.getPixel(20, 1)).toBe(1);
    expect(fb.getPixel(22, 1)).toBe(1);
    expect(fb.getPixel(23, 1)).toBe(0);

    fb.fillRoundedRect(1, 20, 15, 11, 4);
    expect(fb.getPixel(1, 20)).toBe(0);
    expect(fb.getPixel(8, 25)).toBe(1);
    fb.strokeRoundedRect(20, 20, 15, 11, 4, 2);
    expect(fb.getPixel(27, 25)).toBe(0);
    expectBinary(fb);
  });

  it('preserves lower halves and vertical symmetry in tall rounded rectangles', () => {
    const fb = new PixelBuffer();
    fb.fillRoundedRect(40, 40, 15, 30, 4);
    fb.strokeRoundedRect(70, 40, 15, 30, 4, 2);
    expect(fb.getPixel(47, 69)).toBe(1);
    expect(fb.getPixel(40, 55)).toBe(1);
    expect(fb.getPixel(77, 69)).toBe(1);
    expect(fb.getPixel(70, 55)).toBe(1);
    expect(fb.getPixel(77, 55)).toBe(0);

    for (let y = 0; y < 30; y += 1) {
      for (let x = 0; x < 15; x += 1) {
        expect(fb.getPixel(40 + x, 40 + y)).toBe(fb.getPixel(40 + x, 69 - y));
        expect(fb.getPixel(70 + x, 40 + y)).toBe(fb.getPixel(70 + x, 69 - y));
      }
    }
  });

  it('draws clipped lines with Bresenham endpoints in either direction', () => {
    const fb = new PixelBuffer();
    fb.drawLine(2, 2, 7, 5);
    expect(fb.getPixel(2, 2)).toBe(1);
    expect(fb.getPixel(7, 5)).toBe(1);
    fb.drawLine(12, 5, 12, 1);
    expect(fb.getPixel(12, 1)).toBe(1);
    fb.drawDottedHLine(20, 2, 7, 3);
    expect(fb.getPixel(20, 2)).toBe(1);
    expect(fb.getPixel(21, 2)).toBe(0);
    expect(fb.getPixel(23, 2)).toBe(1);
    fb.drawLine(-5, -5, 500, 500);
    expectBinary(fb);
  });

  it("rasterizes circles and uses 12 o'clock as zero degrees for arcs", () => {
    const fb = new PixelBuffer();
    fb.drawCircle(20, 20, 5);
    expect(fb.getPixel(20, 15)).toBe(1);
    expect(fb.getPixel(25, 20)).toBe(1);
    expect(fb.getPixel(20, 20)).toBe(0);

    fb.fillCircle(50, 20, 3);
    expect(fb.getPixel(50, 20)).toBe(1);
    fb.drawArc(90, 20, 5, 0, 90);
    expect(fb.getPixel(90, 15)).toBe(1);
    expect(fb.getPixel(95, 20)).toBe(1);
    expect(fb.getPixel(85, 20)).toBe(0);
    expectBinary(fb);
  });

  it('keeps short clockwise arc dashes visible around the full circle', () => {
    const fb = new PixelBuffer();
    for (let degree = 0; degree < 360; degree += 6) {
      fb.clear();
      fb.drawArc(240, 136, 42, degree, degree + 2, 2);
      expect(countLit(fb), `arc ${degree}..${degree + 2}`).toBeGreaterThan(0);
      expectBinary(fb);
    }
    for (let degree = 0; degree < 360; degree += 1) {
      fb.clear();
      fb.drawArc(240, 136, 12, degree, degree + 4, 1);
      expect(countLit(fb), `small arc ${degree}..${degree + 4}`).toBeGreaterThan(0);
    }
    fb.clear(true);
    fb.drawArc(240, 136, 12, 60, 64, 1, false);
    expect(countLit(fb)).toBeLessThan(fb.pixels.length);
  });

  it('clamps progress and renders solid and striped bars', () => {
    const solid = new PixelBuffer();
    solid.drawProgressBar(0, 0, 12, 5, 2);
    expect(solid.getPixel(1, 1)).toBe(1);
    expect(solid.getPixel(10, 3)).toBe(1);

    const empty = new PixelBuffer();
    empty.drawProgressBar(0, 0, 12, 5, -1);
    expect(empty.getPixel(1, 1)).toBe(0);

    const striped = new PixelBuffer();
    striped.drawProgressBar(0, 0, 12, 5, 1, 'striped');
    expect(striped.getPixel(1, 1)).toBe(0);
    expectBinary(striped);
  });

  it('converts only binary pixels to opaque RGBA image data', () => {
    const fb = new PixelBuffer();
    fb.setPixel(0, 0);
    const target = {
      width: 480,
      height: 272,
      data: new Uint8ClampedArray(480 * 272 * 4),
    } as ImageData;
    fb.toImageData(target, [250, 251, 252], [1, 2, 3]);
    expect(Array.from(target.data.slice(0, 8))).toEqual([250, 251, 252, 255, 1, 2, 3, 255]);

    const wrongSize = { width: 1, height: 1, data: new Uint8ClampedArray(4) } as ImageData;
    expect(() => fb.toImageData(wrongSize)).toThrow(RangeError);
  });
});

describe('pixel fonts', () => {
  it('measures fixed glyph widths, scale, and letter spacing', () => {
    expect(measurePixelText('A', { font: '5x7' })).toEqual({ width: 5, height: 7 });
    expect(measurePixelText('AB', { font: '5x7' })).toEqual({ width: 11, height: 7 });
    expect(measurePixelText('AB', { font: '5x7', scale: 2 })).toEqual({ width: 22, height: 14 });
    expect(measurePixelText('AB', { font: '5x7', letterSpacing: 0 })).toEqual({ width: 10, height: 7 });
    expect(measurePixelText('00:00', { font: '24x40' })).toEqual({ width: 124, height: 40 });
  });

  it('draws actual 5x7 glyph bitmaps without text APIs', () => {
    const fb = new PixelBuffer();
    drawPixelText(fb, 2, 3, 'A', { font: '5x7' });
    expect(fb.getPixel(3, 3)).toBe(1);
    expect(fb.getPixel(4, 3)).toBe(1);
    expect(fb.getPixel(5, 3)).toBe(1);
    expect(fb.getPixel(2, 3)).toBe(0);
    expect(fb.getPixel(6, 3)).toBe(0);
    expect(fb.getPixel(2, 4)).toBe(1);
    expect(fb.getPixel(6, 4)).toBe(1);
    expectBinary(fb);
  });

  it('supports left, center, and right alignment', () => {
    const centered = new PixelBuffer();
    drawPixelText(centered, 20, 0, 'A', { font: '5x7', align: 'center' });
    expect(centered.getPixel(19, 0)).toBe(1);

    const right = new PixelBuffer();
    drawPixelText(right, 20, 0, 'A', { font: '5x7', align: 'right' });
    expect(right.getPixel(17, 0)).toBe(1);
    expect(right.getPixel(20, 0)).toBe(0);
  });

  it('erases lit glyph pixels for inverted text while preserving its background', () => {
    const fb = new PixelBuffer();
    fb.fillRect(0, 0, 10, 10);
    drawPixelText(fb, 0, 0, 'A', { font: '5x7', on: false });
    expect(fb.getPixel(1, 0)).toBe(0);
    expect(fb.getPixel(2, 0)).toBe(0);
    expect(fb.getPixel(3, 0)).toBe(0);
    expect(fb.getPixel(0, 0)).toBe(1);
    expect(fb.getPixel(8, 8)).toBe(1);
    expectBinary(fb);
  });

  it('truncates at whole glyphs when maxWidth is exceeded', () => {
    expect(measurePixelText('ABCD', { font: '5x7', maxWidth: 17 })).toEqual({ width: 17, height: 7 });
    expect(measurePixelText('ABCD', { font: '5x7', maxWidth: 16 })).toEqual({ width: 11, height: 7 });
    const fb = new PixelBuffer();
    const expected = new PixelBuffer();
    drawPixelText(fb, 0, 0, 'AB', { font: '5x7', maxWidth: 5 });
    drawPixelText(expected, 0, 0, 'A', { font: '5x7' });
    expect(fb.pixels).toEqual(expected.pixels);
  });

  it('uses a clean fallback outside the 24x40 timer character set', () => {
    const unsupported = new PixelBuffer();
    const fallback = new PixelBuffer();
    const supported = new PixelBuffer();
    drawPixelText(unsupported, 0, 0, 'A', { font: '24x40' });
    drawPixelText(fallback, 0, 0, '?', { font: '24x40' });
    drawPixelText(supported, 0, 0, '0', { font: '24x40' });
    expect(unsupported.pixels).toEqual(fallback.pixels);
    expect(supported.pixels).not.toEqual(fallback.pixels);
  });

  it('provides a genuine bitmap for every required ASCII and symbol character', () => {
    const required = Array.from({ length: 95 }, (_, index) => String.fromCharCode(index + 32)).join('') +
      '°·↑↓←→✓✕⚠•○‹›↺■▶—–…×±';
    const actual = new PixelBuffer();
    const fallback = new PixelBuffer();
    drawPixelText(fallback, 0, 0, '?', { font: '5x7' });

    for (const character of required) {
      actual.clear();
      drawPixelText(actual, 0, 0, character, { font: '5x7' });
      if (character === ' ') {
        expect(countLit(actual)).toBe(0);
      } else if (character !== '?') {
        const isFallback = actual.pixels.every((pixel, index) => pixel === fallback.pixels[index]);
        expect(isFallback, `glyph ${JSON.stringify(character)}`).toBe(false);
      }
    }
  });

  it('covers printable ASCII, OLED symbols, all font sizes, and fallback characters', () => {
    const printable = Array.from({ length: 95 }, (_, index) => String.fromCharCode(index + 32)).join('');
    const symbols = '°·↑↓←→✓✕⚠•○‹›↺■▶—–…×±';
    const fb = new PixelBuffer();
    for (const font of ['5x7', '8x12', '16x24', '24x40'] as const) {
      drawPixelText(fb, 0, 0, printable + symbols + 'λ', { font });
      expect(measurePixelText('0', { font }).height).toBe(Number(font.split('x')[1]));
      expectBinary(fb);
      fb.clear();
    }
  });
});

describe('pixel icons and facade', () => {
  it.each(ICON_NAMES)('draws the %s icon as nonempty binary pixels', (name) => {
    const gfx = createPixelGfx();
    gfx.drawIcon(name, 0, 0, 24);
    expect(countLit(gfx)).toBeGreaterThan(0);
    expectBinary(gfx);
  });

  it.each(['tank', 'container', 'running', 'rinse'] as const)('draws the %s descale illustration', (kind) => {
    const gfx = createPixelGfx();
    gfx.drawDescaleIllustration(kind, 0, 0, 72);
    expect(countLit(gfx)).toBeGreaterThan(20);
    expectBinary(gfx);
  });

  it('thickens large icon strokes perpendicular to their direction and stays in bounds', () => {
    const gfx = createPixelGfx();
    gfx.drawIcon('arrow-left', 10, 10, 48);
    expect(gfx.getPixel(30, 35)).toBe(1);
    expect(gfx.getPixel(30, 36)).toBe(1);
    let outsidePixels = 0;
    for (let y = 0; y < gfx.height; y += 1) {
      for (let x = 0; x < gfx.width; x += 1) {
        if (gfx.getPixel(x, y) === 1 && (x < 10 || x >= 58 || y < 10 || y >= 58)) {
          outsidePixels += 1;
        }
      }
    }
    expect(outsidePixels).toBe(0);

    gfx.clear();
    gfx.drawIcon('power', 10, 10, 48);
    expect(gfx.getPixel(35, 20)).toBe(1);
    expect(gfx.getPixel(34, 20)).toBe(1);
    expectBinary(gfx);
  });

  it('erases icons with on=false and exposes the complete PixelGfx API', () => {
    const gfx = createPixelGfx();
    gfx.clear(true);
    gfx.drawIcon('x', 10, 10, 24, false);
    expect(Array.from(gfx.pixels).some((pixel) => pixel === 0)).toBe(true);
    gfx.clear();
    gfx.drawText(0, 0, '93°C', { font: '8x12' });
    expect(gfx.measureText('93°C', { font: '8x12' })).toEqual({ width: 35, height: 12 });
    expect(countLit(gfx)).toBeGreaterThan(0);
    expectBinary(gfx);
  });
});
