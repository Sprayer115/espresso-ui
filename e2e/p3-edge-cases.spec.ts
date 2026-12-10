import { expect, test } from './helpers';
import { advanceSimulation, installSimulationClock, loadScenario, rotaryKnob, turn } from './helpers';

test.describe('P3 interaction and archive edge cases', () => {
  test.beforeEach(async ({ page }) => {
    await installSimulationClock(page);
    await page.goto('/');
  });

  test('physical hold returns from Brew Setup and a 500ms hold leaks no short click', async ({ page }) => {
    await loadScenario(page, 'ready-usual');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-setup"]')).toBeVisible();
    const knob = rotaryKnob(page);
    const bounds = await knob.boundingBox();
    const x = bounds!.x + bounds!.width / 2;
    const y = bounds!.y + bounds!.height / 2;
    await page.mouse.move(x, y);

    await page.mouse.down();
    await page.clock.runFor(500);
    await page.mouse.up();
    await advanceSimulation(page, 220);
    await expect(page.locator('[data-screen="brew-setup"]')).toBeVisible();
    await expect(page.locator('.oled-value-row.is-edit')).toHaveCount(0);

    await page.mouse.down();
    await advanceSimulation(page, 950);
    await page.mouse.up();
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.locator('[data-screen="brew-setup"]')).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-setup"]')).toBeVisible();

    await rotaryKnob(page).focus();
    await page.keyboard.down('Space');
    await advanceSimulation(page, 950);
    await page.keyboard.up('Space');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
  });

  test('scenario reset during visible hold removes the overlay and leaks no later action', async ({ page }) => {
    await loadScenario(page, 'ready-usual');
    const bounds = await rotaryKnob(page).boundingBox();
    await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
    await page.mouse.down();
    await page.clock.runFor(400);
    await expect(page.getByTestId('hold-home-overlay')).toBeVisible();
    await page.mouse.up();
    await expect(page.getByTestId('hold-home-overlay')).toBeVisible();
    await page.getByTestId('toggle-harness').click();
    await page.locator('[data-scenario="cold-heating"]').click();
    await expect(page.getByTestId('hold-home-overlay')).toHaveCount(0);
    await advanceSimulation(page, 250);
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.locator('.oled-boiler-status')).toContainText('64 °C');
    await page.getByTestId('toggle-harness').click();
    await rotaryKnob(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-setup"]')).toBeVisible();
  });

  test('reduced motion removes scale and the Hold Ring is centered at 240,136', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await loadScenario(page, 'ready-usual');
    const bounds = await rotaryKnob(page).boundingBox();
    await page.mouse.move(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height / 2);
    await page.mouse.down();
    await advanceSimulation(page, 400);
    const center = page.locator('.oled-hold-home-center');
    await expect(center).toHaveCSS('transform', 'none');
    const oled = await page.locator('.oled-display').boundingBox();
    const ring = await page.locator('.oled-hold-home-center > svg').first().boundingBox();
    const scaleX = oled!.width / 480;
    const scaleY = oled!.height / 272;
    expect((ring!.x + ring!.width / 2 - oled!.x) / scaleX).toBeCloseTo(240, 1);
    expect((ring!.y + ring!.height / 2 - oled!.y) / scaleY).toBeCloseTo(136, 1);
    await page.mouse.up();
    await expect(page.getByTestId('hold-home-overlay')).toHaveCount(0);
    await page.mouse.down();
    await advanceSimulation(page, 400);
    await expect(page.getByTestId('hold-home-oled-ring')).toHaveAttribute('data-progress', '0');
    await page.mouse.up();
    await expect(page.getByTestId('hold-home-overlay')).toHaveCount(0);
  });

  test('Pro result has fixed deviation values and no PREV even with previous-shot data', async ({ page }) => {
    await loadScenario(page, 'dial-in-sour');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await advanceSimulation(page, 8000);
    await page.keyboard.press('Enter');
    await advanceSimulation(page, 1300);
    const result = page.locator('[data-screen="brew-result"]');
    await expect(result.locator('.oled-result-cell.is-actual')).toHaveText(['0:08', '7.2 g', '9.0 bar', '93.0 °C']);
    await expect(result.locator('.oled-result-cell.is-target')).toHaveText(['0:28', '36.0 g', '9.0 bar', '93.0 °C']);
    await expect(result.locator('.oled-result-cell.is-actual').evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-deviates')))).resolves.toEqual(['true', 'true', 'false', 'false']);
    await expect(result.locator('.is-prev')).toHaveCount(0);
  });

  test('P2 serves archived assets and retains the original P2 Home interaction', async ({ page }) => {
    const assets: string[] = [];
    page.on('response', (response) => {
      if (response.url().includes('/assets/')) assets.push(response.url());
    });
    await page.goto('/p2/');
    await expect(page.getByTestId('power-button')).toBeVisible();
    await page.getByTestId('power-button').click();
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.locator('[data-screen-id="onboarding"]')).toHaveCount(0);
    await expect(page.locator('.oled-home-tile')).toHaveCount(5);
    await expect(page.locator('.oled-home-key-light')).toHaveCount(0);
    await expect(page.locator('.oled-home-context')).toBeVisible();
    expect(assets.some((url) => url.includes('/p2/assets/index-CmUIxdoS.js'))).toBe(true);
    expect(assets.some((url) => url.includes('/p2/assets/index-BY8oXqFT.css'))).toBe(true);
    expect(assets.every((url) => !url.match(/\/assets\/index-(?!CmUIxdoS|BY8oXqFT)/))).toBe(true);

    await page.getByRole('button', { name: 'Rotary control' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-setup"]')).toBeVisible();
    await expect(page.locator('.oled-value-row')).toHaveCount(4);
    await expect(page.locator('[data-testid="brew-start"]')).toHaveCount(0);
    await expect(page.locator('.oled-start-button')).toBeVisible();
  });
});
