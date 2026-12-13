// Run against the same built pages and Chromium instance as the site-wide smoke test.
import assert from 'node:assert/strict';

export async function motionSmoke(browser, base, bad) {
  async function check(name, options, visit) {
    const context = await browser.newContext({ viewport: { width: 1120, height: 700 }, locale: 'zh-CN', ...options });
    const page = await context.newPage();
    page.on('pageerror', (error) => bad(name, error.message));
    try {
      await visit(page);
    } catch (error) {
      bad(name, error.message.slice(0, 300));
    } finally {
      await context.close();
    }
  }

  await check('gallery focus', {}, async (page) => {
    await page.goto(base + 'gallery.html');
    await page.waitForSelector('.gl-grid.is-laid');
    // Interrupt both an exit and a return to the full grid in one frame.
    const selection = await page.locator('[data-filter]').evaluateAll((buttons) => {
      const [all, first, last] = buttons;
      for (const button of [first, all, last]) button.click();
      return { series: last.dataset.filter, total: Number(last.querySelector('sup').textContent) };
    });
    await page.waitForFunction(({ series, total }) => {
      const tiles = [...document.querySelectorAll('.gl-tile:not(.is-out)')];
      return tiles.length === total && tiles.every((tile) =>
        tile.dataset.series === series && !tile.inert && getComputedStyle(tile).opacity === '1');
    }, selection);
    const photo = page.locator('.gl-tile:not(.is-out)').first();
    await photo.hover();
    await page.waitForSelector('.cursor.sharp');
    assert.equal(await page.locator('.gl-tile.is-out img[style*="scale("]').count(), 0);
    assert.equal(await photo.locator('img').evaluate((img) => getComputedStyle(img).transitionProperty), 'opacity');
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('.cursor.on').count(), 0);
    await photo.click();
    await page.waitForSelector('.pswp__counter');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.pswp', { state: 'detached' });
    assert.ok(await photo.evaluate((tile) => tile === document.activeElement));
  });

  const series = base + 'series-old-garden.html';
  await check('darkroom deep link', {}, async (page) => {
    await page.goto(series + '#f7');
    await page.waitForSelector('html.gl, html.no-gl');
    if (await page.locator('html.no-gl').count()) {
      await page.waitForSelector('#f7 .fr-open');
      return;
    }
    const counter = (n) => page.waitForFunction((n) =>
      parseInt(document.querySelector('.pswp__counter')?.textContent, 10) === n, n);
    await counter(7);
    await page.keyboard.press('ArrowRight');
    await counter(8);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.pswp', { state: 'detached' });
    const frame = page.locator('.frame-open.is-on[data-frame="8"]');
    await frame.waitFor();
    assert.equal(new URL(page.url()).hash, '#f8');
    // This is a side print in a three-print row. The actual picture under the optical axis
    // must match the number on the button after the viewer closes.
    const { width, height } = page.viewportSize();
    await page.mouse.move(width / 2, height / 2);
    await page.waitForSelector('.cursor.projected.sharp');
    assert.equal(await page.locator('.frame-open').getAttribute('data-frame'), '8');
    await frame.focus();
    await page.keyboard.press('Enter');
    await counter(8);
    // Click before the zoom ends, without waiting for the button to stop moving.
    await page.locator('.pswp__button--close').evaluate((button) => button.click());
    await page.waitForSelector('.pswp', { state: 'detached' });
    assert.ok(await frame.evaluate((button) => button === document.activeElement));
  });

  await check('reduced motion', { reducedMotion: 'reduce' }, async (page) => {
    await page.goto(series + '#f12');
    await page.waitForSelector('html.no-gl');
    await page.waitForFunction(() => {
      const r = document.getElementById('f12').getBoundingClientRect();
      return r.top < innerHeight && r.bottom > 0;
    });
    assert.equal(await page.locator('.cursor, canvas.stage, .pswp').count(), 0);
    const label = page.locator('#f12 figcaption .fr-caption');
    await label.evaluate((node) => { node.textContent ||= 'Caption'; });
    assert.ok(await label.isVisible());
    await page.locator('#f12 .fr-open').click();
    await page.waitForSelector('.pswp__counter');
    assert.equal(parseInt(await page.locator('.pswp__counter').textContent(), 10), 12);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.pswp', { state: 'detached' });
    await page.waitForSelector('#f13 .fr-open:focus');
    assert.equal(new URL(page.url()).hash, '#f13');
  });
}
