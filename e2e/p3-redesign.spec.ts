import { expect, test } from './helpers';
import {
  advanceSimulation,
  captureDevice,
  clockSeconds,
  installSimulationClock,
  loadScenario,
  rotaryKnob,
  turn,
} from './helpers';

test.describe('P3 redesign behavior', () => {
  test.beforeEach(async ({ page }) => {
    await installSimulationClock(page);
    await page.goto('/');
  });

  test('first boot teaches the rotary control and keeps SIMPLE mode out of setup/result chrome', async ({ page }, testInfo) => {
    await page.getByTestId('power-button').click();
    const onboarding = page.locator('[data-screen-id="onboarding"]');
    await expect(onboarding).toBeVisible();
    await expect(onboarding).toContainText('TURN');
    await expect(onboarding).toContainText('NAVIGATE');
    await expect(onboarding).toContainText('PRESS');
    await expect(onboarding).toContainText('SELECT');
    await expect(onboarding).toContainText('HOLD');
    await expect(onboarding).toContainText('HOME');
    await expect(onboarding).toContainText('EXPERIENCE MODE');
    await captureDevice(page, testInfo, 'board-1-onboarding-simple');

    await rotaryKnob(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect(onboarding).toContainText('Bar, Pre-Infusion & Telemetry');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();

    await loadScenario(page, 'ready-usual');
    await turn(page, 4);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="settings"]')).toContainText('SIMPLE');
    await turn(page, 1, 'ArrowLeft');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await turn(page, 4, 'ArrowLeft');
    await page.keyboard.press('Enter');
    const setup = page.locator('[data-screen="brew-setup"]');
    await expect(setup).toBeVisible();
    await expect(setup.locator('.oled-value-row')).toHaveCount(2);
    await expect(setup).toContainText('AMOUNT');
    await expect(setup).toContainText('TEMP');
    await expect(setup).not.toContainText('PRESSURE');
    await expect(setup).not.toContainText('PRE-INFUSION');
    await expect(setup).not.toContainText('SIMPLE');
    await captureDevice(page, testInfo, 'board-5-simple-setup');

    await page.keyboard.press('Enter');
    await advanceSimulation(page, 8000);
    await page.keyboard.press('Enter');
    await advanceSimulation(page, 1300);
    const result = page.locator('[data-screen="brew-result"]');
    await expect(result).toBeVisible();
    await expect(result).toContainText('SHOT RESULT');
    await expect(result).toContainText('TIME');
    await expect(result).toContainText('AMOUNT');
    await expect(result).not.toContainText('PREV');
    await expect(result).not.toContainText('PRESS');
    await expect(result).toContainText('ADJUST RECIPE');
    await captureDevice(page, testInfo, 'board-5-simple-result');

    await page.getByTestId('power-button').click();
    await page.getByTestId('power-button').click();
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.locator('[data-screen-id="onboarding"]')).toHaveCount(0);
  });

  test('first boot PRO exposes four fields, focused pre-infusion help and deviation-only ACT highlighting', async ({ page }, testInfo) => {
    await page.getByTestId('power-button').click();
    await rotaryKnob(page).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();

    await loadScenario(page, 'ready-usual');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    const setup = page.locator('[data-screen="brew-setup"]');
    await expect(setup.locator('.oled-value-row')).toHaveCount(4);
    await expect(setup).toContainText('PRESSURE');
    await expect(setup).toContainText('YIELD');
    await expect(setup).toContainText('PRE-INFUSION');
    await expect(setup).not.toContainText('PRO');
    await turn(page, 1, 'ArrowLeft');
    await expect(setup).toContainText('Pre-wets coffee bed');
    await captureDevice(page, testInfo, 'board-5-pro-setup-focused-preinfusion');

    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await advanceSimulation(page, 8000);
    await page.keyboard.press('Enter');
    await advanceSimulation(page, 1300);
    const result = page.locator('[data-screen="brew-result"]');
    await expect(result).toBeVisible();
    await expect(result.locator('.oled-result-row-head')).toHaveText(['', 'ACT', 'SET']);
    await expect(result.locator('.oled-result-cell.is-actual')).toHaveCount(4);
    await expect(result.locator('.oled-result-cell.is-target')).toHaveCount(4);
    await expect(result.locator('.is-prev')).toHaveCount(0);
    await expect(result).not.toContainText('PREV');
    await expect(result).not.toContainText('ON TARGET');
    await expect(result).not.toContainText('BALANCED');
    await expect(result).not.toContainText('SOUR');

    const actual = result.locator('.oled-result-cell.is-actual');
    const targets = result.locator('.oled-result-cell.is-target');
    for (let index = 0; index < 4; index += 1) {
      const differs = (await actual.nth(index).textContent()) !== (await targets.nth(index).textContent());
      await expect(actual.nth(index)).toHaveCSS('color', differs ? 'rgb(255, 255, 255)' : 'rgb(138, 138, 138)');
      await expect(actual.nth(index)).toHaveCSS('font-weight', differs ? '600' : '400');
      await expect(actual.nth(index)).toHaveCSS('font-size', '18px');
      await expect(targets.nth(index)).toHaveCSS('color', 'rgb(138, 138, 138)');
      await expect(targets.nth(index)).toHaveCSS('font-size', '14px');
    }
    await expect(result).toContainText('ADJUST');
    await expect(result).not.toContainText('ADJUST RECIPE');
    await captureDevice(page, testInfo, 'board-5-pro-result-deviations');
  });

  test('Settings keeps five double-height items in a three-row rotary viewport without STANDBY', async ({ page }, testInfo) => {
    await loadScenario(page, 'ready-usual');
    await turn(page, 4);
    await page.keyboard.press('Enter');
    const settings = page.locator('[data-screen="settings"]');
    await expect(settings).toBeVisible();
    await expect(settings).toContainText('MODE');
    await expect(settings).toContainText('DESCALE');
    await expect(settings).toContainText('BACKFLUSH');
    await expect(settings).toContainText('1 / 5');
    await expect(settings).not.toContainText('STANDBY');
    await expect(settings.locator('.oled-settings-row:visible')).toHaveCount(3);
    await captureDevice(page, testInfo, 'board-1-settings-initial');

    await turn(page, 4);
    await expect(settings).toContainText('SOUND');
    await expect(settings).toContainText('5 / 5');
    await expect(settings.locator('.oled-settings-row.is-focused')).toContainText('SOUND');
    await expect(settings.locator('.oled-settings-row:visible')).toHaveCount(3);
    const sound = await settings.locator('.oled-settings-row.is-focused').boundingBox();
    const oled = await page.locator('.oled-display').boundingBox();
    expect(sound).not.toBeNull();
    expect(oled).not.toBeNull();
    expect(sound!.y + sound!.height).toBeLessThanOrEqual(oled!.y + oled!.height);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Muted' })).toBeVisible();
    await turn(page, 4, 'ArrowLeft');
    await expect(settings.locator('.oled-settings-row.is-focused')).toContainText('MODE');
    await page.keyboard.press('Enter');
    await expect(settings).toContainText('SIMPLE');
    await page.keyboard.press('Enter');
    await expect(settings).toContainText('PRO');
  });

  test('Home Option 1B uses one bottom detent light and preserves preparation while heating', async ({ page }, testInfo) => {
    await loadScenario(page, 'ready-usual');
    const home = page.locator('[data-screen-id="home"]');
    await expect(home.locator('.oled-home-tile')).toHaveCount(5);
    await expect(home.locator('.oled-home-tile.is-focused .oled-home-key-light')).toHaveCount(1);
    await page.keyboard.press('ArrowRight');
    await expect(home.locator('.oled-home-tile.is-focused')).toContainText('DOUBLE');
    await expect(home.locator('.oled-home-tile.is-focused .oled-home-key-light')).toHaveCount(1);
    await captureDevice(page, testInfo, 'board-1-home-double');

    await loadScenario(page, 'cold-heating');
    await expect(page.locator('.oled-boiler-status')).toContainText('↑');
    await expect(page.locator('.oled-boiler-status')).toContainText('64 °C');
    await expect(page.locator('.oled-boiler-status')).not.toContainText('ETA');
    await expect(page.locator('.oled-boiler-status')).not.toContainText('→');
    await expect(page.locator('.oled-status-hourglass')).toBeVisible();
    await expect(page.locator('.oled-home-tile').filter({ hasText: 'FLUSH' })).toHaveClass(/is-disabled/);
    await expect(page.locator('[data-testid="thermal-strip"]')).toContainText('HEATING TO 93');
    await captureDevice(page, testInfo, 'board-2-home-cold-heating');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="brew-setup"]')).toBeVisible();
    await expect(page.locator('.oled-start-button')).toHaveClass(/is-locked/);
    await expect(page.locator('.oled-start-button')).toContainText('HEATING');
    const lockSeconds = clockSeconds(await page.locator('.oled-start-button').textContent());
    expect(lockSeconds).toBeGreaterThan(0);
    expect(lockSeconds).toBeLessThanOrEqual(130);
  });

  test('Thermal status centers its thermometer with the phase label in every variant', async ({ page }) => {
    const expectCenteredThermometer = async () => {
      const strip = page.getByTestId('thermal-strip');
      const iconBounds = await strip.locator('svg').first().boundingBox();
      const labelBounds = await strip.locator('.oled-thermal-title').boundingBox();
      expect(iconBounds).not.toBeNull();
      expect(labelBounds).not.toBeNull();
      expect(iconBounds!.y + iconBounds!.height / 2).toBeCloseTo(labelBounds!.y + labelBounds!.height / 2, 1);
    };

    for (const scenario of ['cold-heating', 'overheat-101'] as const) {
      await loadScenario(page, scenario);
      await expectCenteredThermometer();
    }

    await loadScenario(page, 'ready-usual');
    await turn(page, 2);
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen="steam"]')).toHaveAttribute('data-steam-state', 'heating');
    await expectCenteredThermometer();
  });

  test('Steam V1 exposes active/post-steam actions and cooldown flush runs at 4× without changing water rate', async ({ page }, testInfo) => {
    await loadScenario(page, 'ready-usual');
    await turn(page, 2);
    await page.keyboard.press('Enter');
    const steam = page.locator('[data-screen="steam"]');
    await expect(steam).toHaveAttribute('data-steam-state', 'heating');
    await expect(steam).toContainText('HEATING TO 140');
    await captureDevice(page, testInfo, 'board-3-steam-heating');
    await advanceSimulation(page, 40000);
    await page.keyboard.press('Enter');
    await expect(steam).toHaveAttribute('data-steam-state', 'steaming');
    await expect(steam).toContainText('STOP STEAM');
    await expect(steam.locator('.oled-steam-timer')).toHaveCSS('font-size', '38px');
    await advanceSimulation(page, 18000);
    await captureDevice(page, testInfo, 'board-3-steaming-active');
    await page.keyboard.press('Enter');
    await expect(steam).toHaveAttribute('data-steam-state', 'complete');
    await expect(steam).toContainText('STEAM COMPLETE');
    await expect(steam).toContainText('BACK HOME');
    await expect(steam).toContainText('STEAM AGAIN');
    await captureDevice(page, testInfo, 'board-3-post-steam');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.locator('.oled-boiler-status')).toContainText('140 °C');

    await loadScenario(page, 'post-steam-cooldown');
    await expect(page.locator('.oled-home-tile').filter({ hasText: 'FLUSH' })).not.toHaveClass(/is-disabled/);
    await expect(page.locator('[data-testid="thermal-strip"]')).toContainText('COOLING TO 93');
    await expect(page.locator('[data-testid="thermal-strip"]')).toContainText('FLUSH COOLS FASTER');
    await captureDevice(page, testInfo, 'board-2-home-cooldown');
    await turn(page, 3);
    await page.keyboard.press('Enter');
    const flush = page.locator('[data-screen="flush"]');
    await expect(flush).toContainText('COOLDOWN FLUSH');
    await expect(flush).toContainText('~4× faster cooling');
    await expect(flush).not.toContainText('2.5');
    await page.keyboard.press('Enter');
    const etaBefore = await page.locator('.oled-boiler-eta').textContent();
    await advanceSimulation(page, 1000);
    expect(clockSeconds(await page.locator('.oled-boiler-eta').textContent())).toBe(clockSeconds(etaBefore) - 4);
    await expect(flush).toContainText('8 ml');
    await advanceSimulation(page, 12000);
    await expect(page.locator('.oled-boiler-status')).toContainText('93 °C');
    await expect(page.locator('.oled-ready-dot')).toBeVisible();
  });

  test('Hold Home has a 150ms deadzone, synchronized rings, guarded cancellation and reduced-motion fallback', async ({ page }, testInfo) => {
    await loadScenario(page, 'ready-usual');
    const knob = rotaryKnob(page);
    const bounds = await knob.boundingBox();
    expect(bounds).not.toBeNull();
    const x = bounds!.x + bounds!.width / 2;
    const y = bounds!.y + bounds!.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.clock.runFor(120);
    await expect(page.getByTestId('hold-home-overlay')).toHaveCount(0);
    await page.clock.runFor(380);
    const overlay = page.getByTestId('hold-home-overlay');
    await expect(overlay).toBeVisible();
    const { oledOffset, knobOffset, oledProgress, knobProgress } = await page.evaluate(() => {
      const oled = document.querySelector('[data-testid="hold-home-oled-ring"]')!;
      const knob = document.querySelector('[data-testid="rotary-hold-ring"]')!;
      return {
        oledOffset: Number(oled.getAttribute('stroke-dashoffset')),
        knobOffset: Number(knob.getAttribute('stroke-dashoffset')),
        oledProgress: Number(oled.getAttribute('data-progress')),
        knobProgress: Number(knob.getAttribute('data-progress')),
      };
    });
    expect(oledProgress).toBe(knobProgress);
    expect(oledOffset / (2 * Math.PI * 42)).toBeCloseTo(knobOffset / (2 * Math.PI * 49), 6);
    expect(oledOffset / (2 * Math.PI * 42)).toBeLessThan(0.65);
    expect(oledOffset / (2 * Math.PI * 42)).toBeGreaterThan(0.3);
    await captureDevice(page, testInfo, 'board-3-hold-home-overlay');
    await page.mouse.up();
    await page.clock.runFor(220);
    await expect(overlay).toHaveCount(0);
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();

    await page.mouse.down();
    await page.clock.runFor(500);
    await page.mouse.up();
    await page.clock.runFor(220);
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await page.mouse.down();
    await page.clock.runFor(950);
    await page.mouse.up();
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
    await expect(page.getByTestId('hold-home-overlay')).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.mouse.down();
    await page.clock.runFor(300);
    await expect(page.getByTestId('hold-home-overlay')).toBeVisible();
    await expect(page.getByTestId('hold-home-overlay')).toHaveCSS('backdrop-filter', /blur/);
    await page.mouse.up();
  });

  test('Descale V2 follows the connected track and exits without a completion subtitle', async ({ page }, testInfo) => {
    await loadScenario(page, 'descale-due');
    await turn(page, 5);
    await page.keyboard.press('Enter');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    const wizard = page.locator('[data-screen="descale-step"]');
    await expect(wizard).toHaveAttribute('data-descale-step', '2');
    await expect(page.getByLabel('Descaling step 2 of 4')).toBeVisible();
    await expect(wizard).toContainText('MIX');
    await expect(wizard).toContainText('CUP');
    await expect(wizard).toContainText('RUN');
    await expect(wizard).toContainText('RINSE');
    await expect(wizard).not.toContainText('STEP 2 OF 4');
    await expect(wizard).toContainText('PLACE CONTAINER');
    await expect(wizard).toContainText('NEXT: AUTOMATIC DESCALING');
    await captureDevice(page, testInfo, 'board-4-descale-step-2');

    await page.keyboard.press('Enter');
    await expect(wizard).toHaveAttribute('data-descale-step', '3');
    await expect(wizard).toContainText('DESCALING IN PROGRESS');
    await expect(wizard).toContainText('NEXT: RINSE & REFILL TANK');
    await expect(wizard.locator('.oled-descale-countdown')).toHaveCSS('font-size', '26px');
    await captureDevice(page, testInfo, 'board-4-descale-step-3');
    await advanceSimulation(page, 19000);
    await expect(wizard).toHaveAttribute('data-descale-step', '4');
    await page.keyboard.press('Enter');
    await expect(wizard).toHaveAttribute('data-descale-step', '5');
    await expect(wizard).toContainText('DESCALING COMPLETE');
    await expect(wizard).toContainText('RETURN TO HOME');
    await expect(wizard).not.toContainText('Ready to brew again');
    await expect(wizard).not.toContainText('System clean');
    await expect(wizard.locator('.oled-message-subtitle')).toHaveCount(0);
    await expect(page.locator('.oled-water-status')).toContainText('100%');
    await expect(page.getByLabel('Descaling due')).toHaveCount(0);
    await captureDevice(page, testInfo, 'board-4-descale-complete');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
  });

  test('P2 archive is a separate functional build with a return link to P3', async ({ page }) => {
    await page.goto('/');
    const versionNav = page.getByRole('navigation', { name: 'Prototype versions' });
    await expect(versionNav).toContainText('v3 · P3 Redesign');
    await versionNav.getByRole('link', { name: /v2 · P2 Baseline/ }).click();
    await expect(page).toHaveURL(/\/p2\/?$/);
    await expect(page.getByTestId('device-frame')).toBeVisible();
    await expect(page.locator('[data-screen-id="power-off"]')).toBeVisible();
    const archiveNav = page.getByRole('navigation', { name: 'Prototype versions' });
    await expect(archiveNav).toContainText('v2 · P2 Baseline');
    await archiveNav.getByRole('link', { name: /v3 · P3 Redesign/ }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('[data-screen-id="power-off"]')).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Prototype versions' })).toContainText('v3 · P3 Redesign');
  });
});
