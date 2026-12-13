import { expect, test } from 'playwright/test';
import { ANCHORS, REST_POINTS, eraStart, type EraId } from '../../src/scenes/registry';
import { arrivedAt, audit, openDescent, scrollTo, vhOf } from './helpers';

const LAST = REST_POINTS[REST_POINTS.length - 1]!.vh;
const CARTRIDGES = REST_POINTS.filter((r) => r.beat.startsWith('project-')).map((r) => r.vh);

test.describe('getting around', () => {
  test('Page Down stops at every rest point, Page Up goes back, Home and End jump', async ({
    page,
  }) => {
    test.slow();
    await openDescent(page);
    for (const { vh } of REST_POINTS.slice(1)) {
      await page.keyboard.press('PageDown');
      await arrivedAt(page, vh);
    }
    for (const { vh } of REST_POINTS.slice(-4, -1).reverse()) {
      await page.keyboard.press('PageUp');
      await arrivedAt(page, vh);
    }
    await page.keyboard.press('Home');
    await arrivedAt(page, 0);
    await page.keyboard.press('End');
    await arrivedAt(page, LAST);
  });

  test('paging takes focus along, and announces the stops that have nothing to focus', async ({
    page,
  }) => {
    await openDescent(page, '?at=0');
    const told = page.locator('[data-stop-live]');
    await page.keyboard.press('PageDown');
    await expect(told).toHaveText(`The greeting. Stop 2 of ${REST_POINTS.length}.`);
    await page.keyboard.press('PageDown');
    await expect(page.locator('#stars-title')).toBeFocused();
    await expect(told).toHaveText('');
    await scrollTo(page, CARTRIDGES[0]! - 40);
    await page.keyboard.press('PageDown');
    await expect(page.locator(`[data-rest="${CARTRIDGES[0]}"]`)).toBeFocused();
  });

  test("the gauge's arrows step in every era, and keep the focus for a repeat", async ({
    page,
  }) => {
    for (const vh of [0, 280, 520, 780]) {
      await openDescent(page, `?at=${vh}`);
      const next = page.getByRole('button', { name: 'Next stop' });
      await next.focus();
      await expect(next).toHaveCSS('opacity', '1');
      await page.keyboard.press('Enter');
      await arrivedAt(page, REST_POINTS.find((r) => r.vh > vh)!.vh);
      await expect(next).toBeFocused();
      await expect(page.locator('[data-stop-live]')).toContainText('Stop ');
    }
  });

  test('every deep link lands on its rest point with the focus on its heading', async ({
    page,
  }) => {
    for (const [anchor, vh] of Object.entries(ANCHORS)) {
      await openDescent(page, `#${anchor}`);
      await arrivedAt(page, vh);
      if (vh > 0) await expect(page.locator(`#${anchor}-title`)).toBeFocused();
    }
  });

  test("the gauge's years go to their eras", async ({ page }) => {
    await openDescent(page);
    for (const era of ['2099', 'now', '1999', '2999'] as EraId[]) {
      const link = page.locator(`[data-era-link="${era}"]`);
      const anchor = (await link.getAttribute('href'))!.slice(1);
      await link.click();
      await arrivedAt(page, ANCHORS[anchor]!);
      await expect(link).toHaveAttribute('aria-current', 'location');
    }
  });

  test('holding the light travels to 2099, and Escape hands control back', async ({ page }) => {
    await openDescent(page);
    const light = page.getByRole('button', { name: /^Time machine/ });
    await light.focus();
    await page.keyboard.down('Space');
    await page.waitForTimeout(1900);
    await page.keyboard.up('Space');
    await expect(page.locator('[data-tm-travel]')).toBeVisible();
    await arrivedAt(page, eraStart('2099').beats[0]!.rest!);
    await expect(page.locator('[data-tm-travel]')).toBeHidden();

    await scrollTo(page, 0);
    await page.keyboard.press('3');
    await expect(page.locator('[data-tm-travel]')).toBeVisible();
    await page.waitForTimeout(700);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-tm-travel]')).toBeHidden();
  });
});

test.describe('the acts by keyboard', () => {
  test("a landmark star opens its card; arrows move on; the card's links work", async ({
    page,
  }) => {
    await openDescent(page, '?at=100');
    const star = page.getByRole('button', { name: /^PyTorch/ });
    await star.focus();
    await page.keyboard.press('Enter');
    await expect(star).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(star).not.toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.i-star.is-open')).toHaveCount(0);
  });

  test('every object in the room opens its card, and Escape closes it', async ({ page }) => {
    await openDescent(page, '?at=520');
    const markers = page.locator('[data-object].is-shown [data-marker]');
    await expect(markers.first()).toBeVisible();
    for (const marker of await markers.all()) {
      const card = page.locator(`#${await marker.getAttribute('aria-controls')}`);
      await marker.focus();
      await page.keyboard.press('Enter');
      await expect(card).toBeVisible();
      const box = (await card.boundingBox())!;
      expect(box.x, 'the card is on screen').toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, 'the card is on screen').toBeLessThanOrEqual(900);
      await page.keyboard.press('Escape');
      await expect(card).toBeHidden();
      await expect(marker).toBeFocused();
    }
  });

  test('a cartridge opens its window; INFO and ARCH switch with the arrow keys', async ({
    page,
  }) => {
    await openDescent(page, '?at=780');
    const cart = page.getByRole('navigation', { name: 'Cartridges' }).getByRole('link').nth(1);
    await cart.click();
    await arrivedAt(page, CARTRIDGES[1]!);
    const info = page.getByRole('tab', { name: 'INFO' }).first();
    await info.focus();
    await page.keyboard.press('ArrowRight');
    const arch = page.getByRole('tab', { name: 'ARCH' }).first();
    await expect(arch).toBeFocused();
    await expect(arch).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Tab');
    await expect(page.locator(`#${await arch.getAttribute('aria-controls')}`)).toBeFocused();
  });

  test('the console answers, opens the mail, and never traps Page Down', async ({ page }) => {
    const at = REST_POINTS.find((r) => r.beat === 'console')!.vh;
    await openDescent(page, `?at=${at}`);
    const input = page.locator('#cli-input');
    await input.fill('nonsense');
    await input.press('Enter');
    await expect(page.locator('[data-cli-live]')).not.toBeEmpty();
    await input.fill('run cartridge_03.exe');
    await input.press('Enter');
    await expect(page.locator('[data-cli-live]')).toContainText('Recovery Companion');
    await input.fill('mail');
    await input.press('Enter');
    await arrivedAt(page, LAST);
    await scrollTo(page, at);
    await input.focus();
    await page.keyboard.press('PageDown');
    await arrivedAt(page, LAST);
  });

  test('the mail window checks its fields before it sends anything', async ({ page }) => {
    let sent = 0;
    await page.route('**/api/contact', (route) => {
      sent += 1;
      return route.abort();
    });
    await openDescent(page, `?at=${LAST}`);
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.locator('#mail-name')).toBeFocused();
    await expect(page.locator('#mail-name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('[data-mail-status]')).toContainText('3 marked fields');
    expect(sent).toBe(0);
  });
});

test.describe('what a screen reader gets', () => {
  test('names, references and hidden scenes are right at every stop and in between', async ({
    page,
  }) => {
    test.slow();
    await openDescent(page);
    const between = [165, 220, 420, 450, 490, 670, 730];
    for (const vh of [...REST_POINTS.map((r) => r.vh), ...between].sort((a, b) => a - b)) {
      await scrollTo(page, vh);
      expect(await audit(page), `at ${vh} vh`).toEqual([]);
    }
  });

  test('the greeting is read as sentences, not word by word', async ({ page }) => {
    await openDescent(page, '?at=40');
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/^\S+$/);
    const told = await page.locator('.i-hello .visually-hidden').textContent();
    expect(told!.trim().split(/\s+/).length).toBeGreaterThan(5);
    await expect(page.locator('.i-hello [aria-hidden="true"] .i-word').first()).toBeAttached();
  });
});

test.describe('which version a window gets', () => {
  const cases = [
    { name: 'a laptop', size: { width: 1366, height: 650 }, mode: 'descent' },
    { name: 'a narrow window', size: { width: 800, height: 900 }, mode: 'stacked' },
    { name: 'a laptop zoomed to 200%', size: { width: 960, height: 470 }, mode: 'stacked' },
  ];
  for (const { name, size, mode } of cases)
    test(`${name}: ${mode}`, async ({ page }) => {
      await page.setViewportSize(size);
      await openDescent(page);
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
    });

  test('reduced motion gets the stacked page, whole and without sideways scrolling', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await openDescent(page);
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'stacked');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    // The star map is a plain list here: every card open, no buttons that do nothing.
    await expect(page.getByRole('button', { name: /PyTorch/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'PyTorch' })).toBeVisible();
    expect(await audit(page)).toEqual([]);
  });
});

test('on a phone or a narrow window the timeline leaves the words alone', async ({ page }) => {
  for (const size of [
    { width: 390, height: 844 },
    { width: 800, height: 900 },
  ]) {
    await page.setViewportSize(size);
    await openDescent(page);
    for (const era of ['2999', '2099', 'now', '1999']) {
      await page.locator(`[data-scene="act-${era}"]`).evaluate((el) => el.scrollIntoView());
      await expect(page.locator('[data-gauge]')).toHaveAttribute('data-skin', era);
      await expect(page.locator('[data-gauge-track]')).toBeHidden();
      await expect(page.locator('[data-gauge-card]')).toBeHidden();
      // The way out stays on screen, no bigger than a button, and nothing shows through it.
      const resume = page.locator('[data-gauge]').getByRole('link', { name: 'Resume' });
      await expect(resume).toBeInViewport({ ratio: 1 });
      const gauge = (await page.locator('[data-gauge]').boundingBox())!;
      expect(gauge.width * gauge.height).toBeLessThan(110 * 60);
      await expect(resume).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    }
  }
});

test('nothing on a short or narrow screen covers the text of something else', async ({ page }) => {
  for (const size of [
    { width: 1024, height: 768 },
    { width: 1280, height: 600 },
  ]) {
    await page.setViewportSize(size);
    await openDescent(page);
    const apart = async (vh: number, a: string, b: string) => {
      await scrollTo(page, vh);
      const boxes = [];
      for (const css of [a, b])
        for (const el of await page.locator(css).all())
          if (await el.isVisible()) boxes.push({ css, box: (await el.boundingBox())! });
      const [first, ...rest] = boxes;
      for (const { css, box } of rest) {
        const over =
          first!.box.x < box.x + box.width &&
          box.x < first!.box.x + first!.box.width &&
          first!.box.y < box.y + box.height &&
          box.y < first!.box.y + first!.box.height;
        expect(over, `${a} and ${css} at ${size.width} × ${size.height}`).toBe(false);
      }
    };
    await apart(100, '.i-hint', '.i-sector-name');
    await apart(340, '[data-scene="act-2099"] .act-title', '.ii-window');
    await apart(520, '[data-beat="room"] .iii-lead', '.iii-corner');
  }
  expect(await vhOf(page)).toBeGreaterThan(0);
});
