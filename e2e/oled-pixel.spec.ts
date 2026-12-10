import { expect, test } from '@playwright/test';

test.describe('1-bit OLED prototype (/oled/)', () => {
  test('renders strictly binary 480x272 pixels across the 4 core screens with no errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/oled/');

    const canvas = page.getByTestId('oled-pixel-canvas');
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute('width', '480');
    await expect(canvas).toHaveAttribute('height', '272');
    await expect(canvas).toHaveAttribute('data-screen-id', 'home');

    const assertStrictlyBinary = async () => {
      const stats = await canvas.evaluate((el: HTMLCanvasElement) => {
        const ctx = el.getContext('2d');
        if (!ctx) throw new Error('2D context unavailable');
        const { data } = ctx.getImageData(0, 0, el.width, el.height);
        let lit = 0;
        let nonBinary = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          const isBlack = r === 0 && g === 0 && b === 0 && a === 255;
          const isWhite = r === 255 && g === 255 && b === 255 && a === 255;
          if (isWhite) lit++;
          else if (!isBlack) nonBinary++;
        }
        return { lit, nonBinary };
      });
      expect(stats.nonBinary).toBe(0);
      expect(stats.lit).toBeGreaterThan(200);
    };

    // 1. Home
    await assertStrictlyBinary();

    // Focus the rotary control knob just like real keyboard navigation
    await page.getByRole('button', { name: 'Rotary control' }).focus();

    // 2. Enter Brew Setup (Home default focus is ESPRESSO)
    await page.keyboard.press('Enter');
    await expect(canvas).toHaveAttribute('data-screen-id', 'brew-setup');
    await assertStrictlyBinary();

    // 3. Start Brew Live (Brew Setup default focus is START)
    await page.keyboard.press('Enter');
    await expect(canvas).toHaveAttribute('data-screen-id', 'brew-live');
    await assertStrictlyBinary();

    // 4. Stop early -> Brew Result
    await page.keyboard.press('Enter');
    await expect(canvas).toHaveAttribute('data-screen-id', 'brew-result');
    await assertStrictlyBinary();

    // Verify navigation link back to main prototype exists
    await expect(page.getByRole('link', { name: /P3 Redesign/i })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
