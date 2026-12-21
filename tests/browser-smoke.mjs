import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

await mkdir('artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const errors = [];
try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 });
  const page = await desktop.newPage();
  page.on('pageerror', error => errors.push('pageerror: '+error.message));
  page.on('console', message => { if(message.type()==='error') errors.push('console: '+message.text()); });
  page.on('requestfailed', request => errors.push('requestfailed: '+request.url()+' '+request.failure()?.errorText));
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  try {
    await page.waitForFunction(() => typeof window.TIDEBREAK_ASSET_STATUS === 'function', null, { timeout: 8000 });
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      readyState: document.readyState,
      scripts: [...document.scripts].map(script => script.src),
      runtimeHook: typeof window.TIDEBREAK_ASSET_STATUS,
      runtimeDiagnostics: window.TIDEBREAK_DIAGNOSTICS ?? null,
      title: document.title
    }));
    throw new Error('Game runtime did not initialize: '+JSON.stringify({diagnostics,errors}));
  }
  try {
    await page.waitForFunction(() => {
      const a = window.TIDEBREAK_ASSET_STATUS();
      return a.sprite.loaded && a.tiles.loaded && a.props.loaded;
    }, null, { timeout: 15000 });
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      assets: window.TIDEBREAK_ASSET_STATUS?.(),
      script: document.querySelector('script[src]')?.src,
      assetUrls: ['assets/tide-spirit-sheet.svg','assets/reef-tiles.svg','assets/reef-props.svg'].map(path => new URL(path, location.href).href)
    }));
    throw new Error('Art assets did not finish loading: '+JSON.stringify({diagnostics,errors}));
  }
  const assets = await page.evaluate(() => window.TIDEBREAK_ASSET_STATUS());
  assert.deepEqual(
    [assets.sprite.width, assets.tiles.width, assets.props.width],
    [704, 512, 512],
    'All original SVG game assets must load at their expected dimensions'
  );
  const layout = await page.evaluate(() => {
    const frame = document.querySelector('#frame').getBoundingClientRect();
    const canvas = document.querySelector('#world');
    return {
      frame: { width: frame.width, height: frame.height },
      canvas: { width: canvas.width, height: canvas.height },
      aspect: frame.width / frame.height
    };
  });
  assert.ok(Math.abs(layout.aspect - 16 / 9) < 0.01, 'Reference landscape frame should remain 16:9');
  await page.locator('#startBtn').click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'artifacts/tidebreak-landscape.png' });
  const canvasStats = await page.evaluate(() => {
    const c = document.querySelector('#world');
    const ctx = c.getContext('2d');
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let colored = 0, samples = 0;
    for (let y = 0; y < c.height; y += 12) {
      for (let x = 0; x < c.width; x += 12) {
        const i = (y * c.width + x) * 4;
        if (Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) > 14) colored++;
        samples++;
      }
    }
    return { colored, samples, diagnostics: window.TIDEBREAK_DIAGNOSTICS };
  });
  assert.ok(canvasStats.colored > 150, 'Rendered scene should contain varied non-monochrome artwork');

  const portrait = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true
  });
  const portraitPage = await portrait.newPage();
  portraitPage.on('pageerror', error => errors.push(error.message));
  await portraitPage.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  const orientation = await portraitPage.locator('#orientationNotice').evaluate(el => getComputedStyle(el).display !== 'none');
  assert.equal(orientation, true, 'Touch portrait should show the rotate-to-landscape prompt');
  await portraitPage.screenshot({ path: 'artifacts/tidebreak-portrait.png' });
  assert.deepEqual(errors, [], 'Browser should not emit uncaught page errors');
  console.log(JSON.stringify({ assets, layout, canvasStats, portraitOrientationPrompt: orientation, errors }, null, 2));
  await portrait.close();
  await desktop.close();
} finally {
  await browser.close();
}
