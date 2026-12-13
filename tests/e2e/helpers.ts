import { expect, type Page } from 'playwright/test';
import { SCROLL_PACE } from '../../src/scenes/registry';

/** Opens the descent with its engine running, and fails the test on any script error. */
export async function openDescent(page: Page, query = ''): Promise<void> {
  page.on('pageerror', (e) => {
    throw e;
  });
  await page.addInitScript(() => localStorage.setItem('four-eras:markers', 'off'));
  await page.goto(`/descent${query}`);
  await expect(page.locator('html')).toHaveAttribute('data-mode', /descent|stacked/);
  await page.waitForLoadState('networkidle');
}

/** Where the visitor is, in map vh. */
export const vhOf = (page: Page): Promise<number> =>
  page.evaluate((pace) => (window.scrollY / window.innerHeight / pace) * 100, SCROLL_PACE);

/** Waits until the page has arrived at `vh` and stayed there. */
export async function arrivedAt(page: Page, vh: number): Promise<void> {
  await expect.poll(async () => Math.round(await vhOf(page)), { timeout: 12_000 }).toBe(vh);
}

/** Scrolls to `vh` the way a visitor's scrollbar does, and lets the scene settle. */
export async function scrollTo(page: Page, vh: number): Promise<void> {
  await page.evaluate(
    ([at, pace]) => window.scrollTo(0, (at! / 100) * window.innerHeight * pace!),
    [vh, SCROLL_PACE],
  );
  await arrivedAt(page, vh);
  await page.waitForTimeout(900);
}

/**
 * What an automatic check can tell about a page's accessibility: ids and references, names,
 * alternative text, list structure, and nothing focusable that cannot be seen or read.
 */
export const audit = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out: string[] = [];
    const tell = (what: string, el: Element, more = '') =>
      out.push(
        `${what}: <${el.tagName.toLowerCase()} id="${el.id}" class="${el.getAttribute('class') ?? ''}"> ${more}`,
      );
    const focusable = 'a[href], button, input, select, textarea, summary, [tabindex]';
    const visible = (el: Element) =>
      el.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true });
    const reachable = (el: Element) =>
      el instanceof HTMLElement &&
      el.tabIndex >= 0 &&
      !(el as HTMLButtonElement).disabled &&
      !el.closest('[inert]') &&
      visible(el);

    const ids = new Map<string, number>();
    for (const el of document.querySelectorAll('[id]')) ids.set(el.id, (ids.get(el.id) ?? 0) + 1);
    for (const [id, n] of ids) if (n > 1) out.push(`the id "${id}" is used ${n} times`);
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for'])
      for (const el of document.querySelectorAll(`[${attr}]`))
        for (const id of el.getAttribute(attr)!.split(/\s+/))
          if (id && !ids.has(id)) tell(`${attr} points at nothing`, el, id);

    for (const el of document.querySelectorAll(focusable)) {
      if (!reachable(el)) continue;
      if (el.closest('[aria-hidden="true"]')) tell('focusable, but hidden from readers', el);
      const labels = (el as HTMLInputElement).labels;
      const name =
        el.getAttribute('aria-label') ??
        document.getElementById(el.getAttribute('aria-labelledby') ?? '')?.textContent ??
        (labels?.length ? labels[0]!.textContent : el.textContent);
      if (!name?.trim()) tell('no name', el);
      if (el.matches('a, button') && el.querySelector('a[href], button')) tell('nested', el);
    }
    for (const el of document.querySelectorAll('img:not([alt])')) tell('no alt text', el);
    for (const el of document.querySelectorAll('svg'))
      if (!el.closest('[aria-hidden="true"]') && !el.hasAttribute('aria-label'))
        if (!el.hasAttribute('aria-labelledby')) tell('drawing neither named nor hidden', el);
    for (const el of document.querySelectorAll('ul > *, ol > *'))
      if (!el.matches('li, script, template')) tell('not a list item', el);

    // A scene that has gone must take everything in it along (an explicit "visible" would not).
    for (const layer of document.querySelectorAll('[data-scene]')) {
      if (getComputedStyle(layer).visibility !== 'hidden') continue;
      for (const el of layer.querySelectorAll(focusable))
        if (reachable(el)) tell('reachable in a hidden scene', el);
    }
    return [...new Set(out)];
  });
