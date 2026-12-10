import { test as base, expect, type Page, type TestInfo } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('https://fonts.googleapis.com/**', (route) => route.fulfill({ status: 200, body: '' }));
    await page.route('https://fonts.gstatic.com/**', (route) => route.abort());
    await use(page);
  },
});

export { expect };

export type HarnessScenario =
  | 'ready-usual'
  | 'cold-heating'
  | 'overheat-101'
  | 'post-steam-cooldown'
  | 'dial-in-sour'
  | 'descale-due'
  | 'low-water'
  | 'sensor-error';

export async function installSimulationClock(page: Page) {
  const now = new Date('2026-12-06T12:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now);
}

export async function loadScenario(page: Page, scenario: HarnessScenario) {
  await page.getByTestId('toggle-harness').click();
  await page.locator(`[data-scenario="${scenario}"]`).click();
  await page.getByTestId('toggle-harness').click();
  await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
  await rotaryKnob(page).focus();
}

export function rotaryKnob(page: Page) {
  return page.getByRole('button', { name: 'Rotary control' });
}

export async function turn(page: Page, count: number, direction: 'ArrowRight' | 'ArrowLeft' = 'ArrowRight') {
  for (let index = 0; index < Math.abs(count); index += 1) {
    await page.keyboard.press(direction);
  }
}

export async function advanceSimulation(page: Page, milliseconds: number) {
  let remaining = milliseconds;
  while (remaining > 0) {
    const chunk = Math.min(1000, remaining);
    await page.clock.runFor(chunk);
    remaining -= chunk;
  }
}

export async function openFirstBootSimple(page: Page) {
  await page.goto('/');
  await expect(page.locator('[data-screen-id="power-off"]')).toBeVisible();
  await page.getByTestId('power-button').click();
  await expect(page.locator('[data-screen-id="onboarding"]')).toBeVisible();
  await rotaryKnob(page).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-screen-id="home"]')).toBeVisible();
}

export async function captureDevice(page: Page, testInfo: TestInfo, name: string) {
  await expect(page.getByTestId('toggle-harness')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const path = testInfo.outputPath(`${name}.png`);
  await page.getByTestId('device-frame').screenshot({ path });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}

export function clockSeconds(text: string | null): number {
  const match = text?.match(/(\d+):(\d{2})/);
  if (!match) throw new Error(`Expected a clock-formatted value, received: ${text ?? 'nothing'}`);
  return Number(match[1]) * 60 + Number(match[2]);
}
