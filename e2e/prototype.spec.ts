import { expect, test } from './helpers';

test.describe('Espresso Machine Interactive Prototype', () => {
  test('starts powered off and heats from cold once the side rocker switch is flipped on', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    await expect(page.locator('[data-screen-id="power-off"]')).toBeVisible();
    await page.getByTestId('power-button').click();
    await expect(page.locator('[data-screen-id="onboarding"]')).toBeVisible();
    await page.getByRole('button', { name: 'Rotary control' }).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();

    await expect(page.locator('.oled-boiler-status')).toContainText('22 °C');
    await expect(page.locator('.oled-status-progress')).toHaveCount(1);
    await expect(page.locator('.oled-boiler-status .oled-status-progress')).toBeVisible();

    const waterBounds = await page.locator('.oled-water-status').boundingBox();
    const boilerBounds = await page.locator('.oled-boiler-status').boundingBox();
    expect(waterBounds).not.toBeNull();
    expect(boilerBounds).not.toBeNull();
    expect(waterBounds!.x + waterBounds!.width).toBeLessThan(boilerBounds!.x);
    await page.screenshot({ path: testInfo.outputPath('cold-start-home.png') });

    const knob = page.getByRole('button', { name: 'Rotary control' });
    await knob.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');

    await expect(page.locator('.oled-steam-screen')).toHaveAttribute(
      'data-steam-state',
      'heating',
    );
    await expect(page.locator('.oled-status-progress')).toHaveCount(1);
    await expect(page.locator('.oled-steam-screen .oled-progress-track')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath('steam-heating.png') });
  });

  test('navigates with mouse wheel, selects with middle-click, and supports long-press back', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');

    const frame = page.getByTestId('device-frame');
    await expect(frame).toBeVisible();
    await expect(page.locator('[data-screen-id="power-off"]')).toBeVisible();

    // Use the ready preset for the immediate two-action brew happy path.
    await page.getByTestId('toggle-harness').click();
    await page.locator('[data-scenario="ready-usual"]').click();
    await page.getByTestId('toggle-harness').click();
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();

    const box = await frame.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width * 0.35;
    const cy = box!.y + box!.height * 0.5;
    await page.mouse.move(cx, cy);

    // Wheel rotates focus from ESPRESSO -> DOUBLE -> STEAM -> SETTINGS
    await page.mouse.wheel(0, 120);
    await expect(page.locator('.oled-home-tile.is-focused')).toContainText('DOUBLE');

    // Middle-click opens DOUBLE ESPRESSO setup (default focus on START)
    await page.mouse.click(cx, cy, { button: 'middle' });
    await expect(page.locator('[data-screen-id="brew-setup"]')).toBeVisible();

    // Second middle-click starts brew immediately (R1.2 <= 2 actions)
    await page.mouse.click(cx, cy, { button: 'middle' });
    await expect(page.locator('[data-screen-id="brew-live"]')).toBeVisible();

    // Short press stops shot -> brew-done
    await page.mouse.click(cx, cy, { button: 'middle' });
    await expect(page.locator('[data-screen-id="brew-done"]')).toBeVisible();

    // Wait 1.4s for brew-result, then Escape back to home
    await page.waitForTimeout(1400);
    await expect(page.locator('[data-screen-id="brew-result"]')).toBeVisible();

    const knob = page.getByRole('button', { name: 'Rotary control' });
    await knob.focus();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('supports P2 test harness scenarios, Under Development fallback, and captures screenshots', async ({
    page,
  }, testInfo) => {
    await page.goto('/');

    // Open harness drawer
    await page.getByTestId('toggle-harness').click();
    await expect(page.getByTestId('harness-drawer')).toBeVisible();

    // Screenshot 1: Ready Home
    await page.locator('[data-scenario="ready-usual"]').click();
    await page.getByTestId('toggle-harness').click();
    await page.screenshot({
      path: testInfo.outputPath('live-home.png'),
    });

    // Load Descale Due scenario & open alert
    await page.getByTestId('toggle-harness').click();
    await page.locator('[data-scenario="descale-due"]').click();
    await page.getByTestId('toggle-harness').click();

    const knob = page.getByRole('button', { name: 'Rotary control' });
    await knob.focus();
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('ArrowRight');
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="descale-due"]')).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('live-descale-due.png'),
    });

    // Start wizard -> step 1 -> Escape -> cancel confirmation
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="descale-step"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-screen-id="descale-cancel"]')).toBeVisible();

    // Confirm Cancel -> return to home, navigate to SETTINGS -> BACKFLUSH (Under Dev)
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="settings"]')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="under-dev"]')).toBeVisible();
  });
});
