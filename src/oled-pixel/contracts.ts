import type { DescaleIllustrationKind, OledIconName } from '../components/oled/OledIcons';

export const OLED_WIDTH = 480 as const;
export const OLED_HEIGHT = 272 as const;

export type DitherPattern = '50%' | '25%' | '12%' | '75%' | 'diagonal' | 'horiz';
export type PixelFontId = '5x7' | '8x12' | '16x24' | '24x40';
export type TextAlign = 'left' | 'center' | 'right';
export type PixelIconName = OledIconName;
export type PixelIllustrationKind = DescaleIllustrationKind;

export interface DrawTextOptions {
  font?: PixelFontId;
  scale?: number;
  align?: TextAlign;
  on?: boolean;
  letterSpacing?: number;
  maxWidth?: number;
}

export interface PixelGfx {
  readonly width: typeof OLED_WIDTH;
  readonly height: typeof OLED_HEIGHT;
  /** Strictly binary 1-bit framebuffer: 0 = pixel OFF (black), 1 = pixel ON (lit). */
  readonly pixels: Uint8Array;

  clear(on?: boolean): void;
  setPixel(x: number, y: number, on?: boolean): void;
  getPixel(x: number, y: number): 0 | 1;

  fillRect(x: number, y: number, w: number, h: number, on?: boolean): void;
  fillDitherRect(
    x: number,
    y: number,
    w: number,
    h: number,
    pattern: DitherPattern,
    on?: boolean,
  ): void;
  strokeRect(x: number, y: number, w: number, h: number, thickness?: number, on?: boolean): void;
  strokeDashedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    dash?: number,
    gap?: number,
    on?: boolean,
  ): void;
  fillRoundedRect(x: number, y: number, w: number, h: number, r: number, on?: boolean): void;
  strokeRoundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    thickness?: number,
    on?: boolean,
  ): void;

  drawHLine(x: number, y: number, len: number, on?: boolean): void;
  drawVLine(x: number, y: number, len: number, on?: boolean): void;
  drawDottedHLine(x: number, y: number, len: number, step?: number, on?: boolean): void;
  drawLine(x0: number, y0: number, x1: number, y1: number, on?: boolean): void;

  drawCircle(cx: number, cy: number, r: number, on?: boolean): void;
  fillCircle(cx: number, cy: number, r: number, on?: boolean): void;
  drawArc(
    cx: number,
    cy: number,
    r: number,
    startDeg: number,
    endDeg: number,
    thickness?: number,
    on?: boolean,
  ): void;

  measureText(text: string, opts?: DrawTextOptions): { width: number; height: number };
  drawText(x: number, y: number, text: string, opts?: DrawTextOptions): void;

  drawIcon(name: PixelIconName, x: number, y: number, size: number, on?: boolean): void;
  drawDescaleIllustration(
    kind: PixelIllustrationKind,
    x: number,
    y: number,
    size?: number,
    on?: boolean,
  ): void;

  drawProgressBar(
    x: number,
    y: number,
    w: number,
    h: number,
    progress: number,
    style?: 'solid' | 'striped',
  ): void;

  toImageData(
    target: ImageData,
    fg?: readonly [number, number, number],
    bg?: readonly [number, number, number],
  ): void;
}

export type PixelZoomMode = '1x-device' | '1x' | '2x' | '3x';
export type OledPhosphorColor = 'white' | 'warm' | 'ice';
