import type {
  DrawTextOptions,
  PixelGfx,
  PixelIconName,
  PixelIllustrationKind,
} from './contracts';
import { drawPixelText, measurePixelText } from './fonts';
import { PixelBuffer } from './framebuffer';
import { drawPixelDescaleIllustration, drawPixelIcon } from './icons';

class OledPixelGfx extends PixelBuffer implements PixelGfx {
  measureText(text: string, opts?: DrawTextOptions): { width: number; height: number } {
    return measurePixelText(text, opts);
  }

  drawText(x: number, y: number, text: string, opts?: DrawTextOptions): void {
    drawPixelText(this, x, y, text, opts);
  }

  drawIcon(name: PixelIconName, x: number, y: number, size: number, on = true): void {
    drawPixelIcon(this, name, x, y, size, on);
  }

  drawDescaleIllustration(
    kind: PixelIllustrationKind,
    x: number,
    y: number,
    size = 72,
    on = true,
  ): void {
    drawPixelDescaleIllustration(this, kind, x, y, size, on);
  }
}

export function createPixelGfx(): PixelGfx {
  return new OledPixelGfx();
}
