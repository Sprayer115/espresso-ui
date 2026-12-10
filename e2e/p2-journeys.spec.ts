import { expect, test } from './helpers';
import {
  advanceSimulation,
  clockSeconds,
  installSimulationClock,
  loadScenario,
  turn,
} from './helpers';

test.setTimeout(60000);

test.describe('P2 usability journeys on the P3 redesign', () => {
  test.beforeEach(async ({ page }) => {
    await installSimulationClock(page);
    await page.goto('/');
  });

  test('KT1: cold heating readiness and unchanged usual espresso in two actions', async ({ page }) => {
    await loadScenario(page, 'cold-heating');
    await expect(page.locator('.oled-boiler-status')).toContainText('↑');
    await expect(page.locator('.oled-boiler-status')).toContainText('64 °C');
    expect(clockSeconds(await page.locator('.oled-boiler-eta').textContent())).toBeGreaterThan(0);
    await expect(page.locator('.oled-ready-dot')).toHaveCount(0);

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-setup"]')).toBeVisible();
    await expect(page.locator('.oled-start-button')).toHaveClass(/is-locked/);
    await expect(page.locator('.oled-start-button')).toContainText('HEATING');
    await expect(page.locator('.oled-value-row').filter({ hasText: 'YIELD' })).toContainText('36.0');
    await expect(page.locator('.oled-value-row').filter({ hasText: 'TEMP' })).toContainText('93.0');

    await advanceSimulation(page, 132000);
    await expect(page.locator('.oled-boiler-status')).toContainText('93 °C');
    await expect(page.locator('.oled-ready-dot')).toBeVisible();
    await expect(page.locator('.oled-boiler-eta')).toHaveCount(0);
    await expect(page.locator('.oled-start-button')).toHaveClass(/is-ready/);
    await expect(page.locator('.oled-start-button')).toHaveText('START');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-live"]')).toBeVisible();
    await expect(page.locator('.oled-value-row')).toHaveCount(0);
  });

  test('KT2: steam heating, explicit stop/post actions and dynamic cooldown back to brew ready', async ({ page }) => {
    await loadScenario(page, 'ready-usual');
    await turn(page, 2);
    await page.keyboard.press('Enter');
    const steam = page.locator('[data-screen="steam"]');
    await expect(steam).toHaveAttribute('data-steam-state', 'heating');
    await expect(steam).toContainText('HEATING STEAM');
    expect(clockSeconds(await page.locator('.oled-boiler-eta').textContent())).toBeGreaterThan(0);

    await advanceSimulation(page, 40000);
    await expect(steam).toHaveAttribute('data-steam-state', 'ready');
    await expect(steam).toContainText('STEAM READY');
    await page.keyboard.press('Enter');
    await expect(steam).toHaveAttribute('data-steam-state', 'steaming');
    await expect(steam).toContainText('STOP STEAM');
    await advanceSimulation(page, 5000);
    await page.keyboard.press('Enter');
    await expect(steam).toHaveAttribute('data-steam-state', 'complete');
    await expect(steam).toContainText('STEAM COMPLETE');
    await expect(steam).toContainText('STEAM AGAIN');

    await page.keyboard.press('Escape');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Boiler cooling progress' })).toBeVisible();
    await expect(page.locator('.oled-boiler-status')).toContainText('↓');
    await expect(page.locator('.oled-boiler-status')).toContainText('140 °C');
    const cooldownSeconds = clockSeconds(await page.locator('.oled-boiler-eta').textContent());
    expect(cooldownSeconds).toBeGreaterThan(0);
    expect(cooldownSeconds).toBeLessThanOrEqual(94);

    await advanceSimulation(page, 47000);
    const laterCooldownSeconds = clockSeconds(await page.locator('.oled-boiler-eta').textContent());
    expect(laterCooldownSeconds).toBeLessThan(cooldownSeconds);
    await expect(page.locator('.oled-ready-dot')).toHaveCount(0);
    await advanceSimulation(page, (laterCooldownSeconds + 1) * 1000);
    await expect(page.locator('.oled-boiler-status')).toContainText('93 °C');
    await expect(page.locator('.oled-ready-dot')).toBeVisible();
    await expect(page.locator('.oled-boiler-eta')).toHaveCount(0);
  });

  test('KT3: result has ACT/SET without PREV and yield/temperature adjustments persist', async ({ page }) => {
    await loadScenario(page, 'dial-in-sour');
    await expect(page.locator('[data-screen="brew-result"]')).toHaveCount(0);
    await expect(page.locator('[data-screen-id="home"]')).not.toContainText('GRIND');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await advanceSimulation(page, 30000);

    const result = page.locator('[data-screen="brew-result"]');
    await expect(result).toBeVisible();
    await expect(result.locator('.oled-result-cell.is-actual')).toHaveText([
      '0:28',
      '36.0 g',
      '9.0 bar',
      '93.0 °C',
    ]);
    await expect(result.locator('.oled-result-cell.is-target')).toHaveText([
      '0:28',
      '36.0 g',
      '9.0 bar',
      '93.0 °C',
    ]);
    await expect(result.locator('.is-prev')).toHaveCount(0);
    await expect(result).not.toContainText('PREV');
    await expect(result).not.toContainText('GRIND');
    for (const cell of await result.locator('.oled-result-cell.is-actual').all()) {
      await expect(cell).toHaveCSS('color', 'rgb(138, 138, 138)');
      await expect(cell).toHaveCSS('font-weight', '400');
    }

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await turn(page, 4);
    await page.keyboard.press('Enter');
    await expect(page.locator('.oled-value-row').filter({ hasText: 'YIELD' })).toContainText('38.0');

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await turn(page, 2);
    await page.keyboard.press('Enter');
    await expect(page.locator('.oled-value-row').filter({ hasText: 'TEMP' })).toContainText('94.0');
    await expect(page.locator('.oled-start-button')).toHaveClass(/is-locked/);
    await expect(page.locator('.oled-start-button')).toContainText('HEATING');
    const temperatureEta = clockSeconds(await page.locator('.oled-start-button').textContent());
    await expect(page.locator('[data-screen-id="brew-setup"]')).not.toContainText('GRIND');

    await page.keyboard.press('Escape');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.locator('[data-testid="thermal-strip"]')).toContainText('HEATING TO 94');
    await expect(page.locator('.oled-home-tile').filter({ hasText: 'ESPRESSO' })).toBeVisible();
    await expect(page.locator('.oled-start-button')).toHaveCount(0);
    await page.keyboard.press('Enter');
    await expect(page.locator('.oled-value-row').filter({ hasText: 'YIELD' })).toContainText('38.0');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-setup"]')).toBeVisible();
    await expect(page.locator('.oled-value-row').filter({ hasText: 'YIELD' })).toContainText('38.0');
    await expect(page.locator('.oled-value-row').filter({ hasText: 'TEMP' })).toContainText('94.0');
    await advanceSimulation(page, (temperatureEta + 1) * 1000);
    await expect(page.locator('.oled-start-button')).toHaveClass(/is-ready/);
    await expect(page.locator('.oled-start-button')).toHaveText('START');
    await expect(page.locator('.oled-boiler-status')).toContainText('94 °C');
  });

  test('KT4: nonblocking alert, all four descale steps and RETURN TO HOME', async ({ page }) => {
    await loadScenario(page, 'descale-due');
    await expect(page.locator('.oled-home-descale-alert')).toHaveText('DESCALE DUE · BREW OK');
    await expect(page.locator('.oled-home-tile').filter({ hasText: 'ESPRESSO' })).not.toHaveClass(/is-disabled/);

    await page.keyboard.press('Enter');
    await expect(page.locator('.oled-start-button')).toHaveClass(/is-ready/);
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-live"]')).toBeVisible();
    await page.keyboard.press('Enter');
    await advanceSimulation(page, 1500);
    await expect(page.locator('[data-screen="brew-result"]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.oled-home-descale-alert')).toHaveText('DESCALE DUE · BREW OK');

    await turn(page, 5);
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="descale-due"]')).toBeVisible();
    await expect(page.locator('.oled-descale-nonblocking')).toHaveText('Brewing still possible · Action recommended');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');

    const wizard = page.locator('[data-screen="descale-step"]');
    for (const [step, title, next] of [
      ['1', 'ADD DESCALER TO TANK', 'NEXT: PLACE CONTAINER'],
      ['2', 'PLACE CONTAINER', 'NEXT: AUTOMATIC DESCALING'],
    ] as const) {
      await expect(wizard).toHaveAttribute('data-descale-step', step);
      await expect(page.getByLabel(`Descaling step ${step} of 4`)).toBeVisible();
      await expect(page.locator('.oled-message-title')).toHaveText(title);
      await expect(wizard).toContainText(next);
      await expect(page.locator('.oled-button')).toHaveText('CONTINUE');
      await page.keyboard.press('Enter');
    }

    await expect(wizard).toHaveAttribute('data-descale-step', '3');
    await expect(page.getByLabel('Descaling step 3 of 4')).toBeVisible();
    await expect(wizard).toContainText('DESCALING IN PROGRESS');
    await expect(wizard).toContainText('NEXT: RINSE & REFILL TANK');
    expect(clockSeconds(await page.locator('.oled-descale-countdown').textContent())).toBeLessThanOrEqual(760);
    await expect(page.locator('.oled-button')).toHaveCount(0);
    await advanceSimulation(page, 19000);
    await expect(wizard).toHaveAttribute('data-descale-step', '4');
    await expect(page.locator('.oled-message-title')).toHaveText('RINSE & REFILL TANK');
    await page.keyboard.press('Enter');
    await expect(wizard).toHaveAttribute('data-descale-step', '5');
    await expect(page.locator('.oled-message-title')).toHaveText('DESCALING COMPLETE');
    await expect(page.locator('.oled-message-subtitle')).toHaveCount(0);
    await expect(page.locator('.oled-button')).toHaveText('RETURN TO HOME');
    await expect(wizard).not.toContainText('Ready to brew again');
    await expect(page.locator('.oled-water-status')).toContainText('100%');

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.locator('.oled-home-descale-alert')).toHaveCount(0);
    await expect(page.getByLabel('Descaling due')).toHaveCount(0);
    await expect(page.locator('.oled-ready-dot')).toBeVisible();
  });
});
