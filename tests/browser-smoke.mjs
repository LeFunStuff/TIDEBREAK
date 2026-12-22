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
      return a.sprite.loaded && a.tiles.loaded && a.props.loaded && a.environment.loaded;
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
    [assets.sprite.width, assets.tiles.width, assets.props.width, assets.environment.width],
    [768, 512, 512, 1024],
    'All local SVG game assets must load at their expected dimensions'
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

  const phoneLandscape = await browser.newContext({
    viewport: { width: 915, height: 412 }, deviceScaleFactor: 1,
    isMobile: true, hasTouch: true
  });
  const phonePage = await phoneLandscape.newPage();
  phonePage.on('pageerror', error => errors.push('phone: '+error.message));
  phonePage.on('console', message => { if(message.type()==='error') errors.push('phone console: '+message.text()); });
  await phonePage.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await phonePage.locator('#startBtn').click();
  await phonePage.waitForTimeout(700);
  const phoneLayout = await phonePage.evaluate(() => {
    const rect = selector => { const r=document.querySelector(selector).getBoundingClientRect(); return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}; };
    return { viewport:{width:innerWidth,height:innerHeight}, frame:rect('#frame'), hud:rect('#hud'), logo:rect('.logo'), stats:rect('.readouts'), progress:rect('#progressTrack'), actions:rect('#foot'), controls:rect('#mobile'), joystick:rect('#joystick'), jump:rect('.jump-action'), dash:rect('.dash-action'), fullscreen:rect('#fullscreenBtn'), worldViewport:window.TIDEBREAK_LAYOUT().viewport, coarse:matchMedia('(pointer:coarse)').matches, landscape:matchMedia('(orientation:landscape)').matches };
  });
  assert.equal(phoneLayout.coarse,true,'Landscape phone context must expose coarse pointer');
  assert.equal(phoneLayout.landscape,true,'Landscape phone viewport must be landscape');
  assert.ok(Math.abs(phoneLayout.frame.width/phoneLayout.frame.height-915/412)<.03,'Landscape phone frame must fill the actual viewport ratio');
  assert.ok(phoneLayout.controls.height>=50,'Landscape phone touch controls must be visible');
  assert.ok(phoneLayout.jump.width>=74 && phoneLayout.jump.height>=74,'Jump button must be enlarged for thumb use');
  assert.ok(phoneLayout.dash.width>=58 && phoneLayout.dash.height>=58,'Dash button must be larger than the previous touch pad');
  assert.ok(phoneLayout.joystick.width>=96 && phoneLayout.joystick.height>=96,'Analogue joystick must be visible on the left');
  assert.ok(phoneLayout.fullscreen.bottom<=phoneLayout.dash.y || phoneLayout.fullscreen.y>=phoneLayout.dash.bottom || phoneLayout.fullscreen.right<=phoneLayout.dash.x || phoneLayout.fullscreen.x>=phoneLayout.dash.right,'Fullscreen utility must not overlap the dash button');
  assert.ok(phoneLayout.worldViewport.height>=540 && phoneLayout.worldViewport.height<=570,'Short landscape phones must zoom the camera so the player stays readable');
  assert.ok(phoneLayout.joystick.x>=0 && phoneLayout.dash.right<=915,'Touch controls must remain inside the viewport');
  assert.ok(phoneLayout.stats.x>=phoneLayout.logo.right,'HUD brand and stats must not overlap');
  assert.ok(phoneLayout.progress.y<phoneLayout.actions.y,'Progress and action controls must have separate rows');
  await phonePage.screenshot({ path: 'artifacts/tidebreak-phone-landscape.png' });
  await phoneLandscape.close();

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
  console.log(JSON.stringify({ assets, layout, canvasStats, phoneLayout, portraitOrientationPrompt: orientation, errors }, null, 2));
  await portrait.close();

  // The visual workshop must load the exact same runtime-authored world and expose editable data.
  const editorPage = await desktop.newPage();
  editorPage.on('pageerror', error => errors.push('editor: '+error.message));
  editorPage.on('console', message => { if(message.type()==='error') errors.push('editor console: '+message.text()); });
  await editorPage.goto('http://127.0.0.1:4173/tools/level-editor.html', { waitUntil: 'networkidle' });
  await editorPage.waitForFunction(() => document.querySelector('#status')?.textContent.startsWith('CONNECTED'), null, { timeout: 12000 });
  const editorState = await editorPage.evaluate(() => {
    const frame = document.querySelector('#runtime');
    const api = frame.contentWindow.TIDEBREAK_EDITOR;
    const data = api.getLayout();
    const diagnostics = frame.contentWindow.TIDEBREAK_DIAGNOSTICS;
    const before = data.platforms[1].x;
    data.platforms[1].x = before + 7;
    api.applyLayout(data, false);
    const after = api.getLayout().platforms[1].x;
    const safeX=api.getLayout().platforms[0].x,invalid=api.getLayout();invalid.platforms[0].x=-100;api.applyLayout(invalid,false);
    let invalidSaveRejected=false;try{api.applyLayout(invalid,true)}catch(e){invalidSaveRejected=/Layout rejected/.test(e.message)}
    const rollbackX=api.getLayout().platforms[0].x;
    return {
      version: data.version,
      invalidSaveRejected,
      rollbackX,
      safeX,
      world: data.world,
      counts: Object.fromEntries(Object.entries(data).filter(([,v]) => Array.isArray(v)).map(([k,v]) => [k,v.length])),
      floorless: diagnostics.floorless,
      editorApi: typeof api.applyLayout === 'function' && typeof api.validate === 'function',
      dragEditRoundTrip: after - before
    };
  });
  assert.equal(editorState.version, '0.0.3.9');
  assert.deepEqual(editorState.world, { width: 25000, height: 4800 });
  assert.equal(editorState.floorless, true, 'Runtime must report a floorless world');
  assert.equal(editorState.editorApi, true, 'Level Workshop must expose its editing API');
  assert.equal(editorState.dragEditRoundTrip, 7, 'Editor edits must reach the game runtime');
  assert.equal(editorState.invalidSaveRejected, true, 'Invalid layout saves must be rejected');
  assert.equal(editorState.rollbackX, editorState.safeX, 'Rejected layout saves must restore the last valid geometry');
  assert.ok(editorState.counts.platforms >= 25 && editorState.counts.moving >= 10);
  await editorPage.screenshot({ path: 'artifacts/tidebreak-level-editor.png', fullPage: true });
  assert.deepEqual(errors, [], 'Browser should not emit uncaught page errors');
  await editorPage.close();

  const labPage = await desktop.newPage();
  labPage.on('pageerror', error => errors.push('lab: '+error.message));
  labPage.on('console', message => { if(message.type()==='error') errors.push('lab console: '+message.text()); });
  await labPage.goto('http://127.0.0.1:4173/tools/dev-lab.html', { waitUntil: 'networkidle' });
  try { await labPage.waitForFunction(() => document.querySelector('#connection')?.textContent.includes('RUNTIME CONNECTED'), null, { timeout: 12000 }); } catch (error) { const diagnostic = await labPage.evaluate(() => ({ status: document.querySelector('#connection')?.textContent, frameSrc: document.querySelector('#runtime')?.src, frameReady: document.querySelector('#runtime')?.contentDocument?.readyState, frameTitle: document.querySelector('#runtime')?.contentDocument?.title, runtimeApi: typeof document.querySelector('#runtime')?.contentWindow?.TIDEBREAK_EDITOR, diagnostics: document.querySelector('#runtime')?.contentWindow?.TIDEBREAK_DIAGNOSTICS })); throw new Error('Development Lab failed to connect: '+JSON.stringify({diagnostic,errors})); }
  const labState = await labPage.evaluate(() => {
    const api = document.querySelector('#runtime').contentWindow.TIDEBREAK_EDITOR;
    const layout = api.getLayout();
    return {
      runtimeApi: typeof api.applyLayout === 'function' && typeof api.validate === 'function',
      world: layout.world,
      platforms: layout.platforms.length,
      physicsControls: !!document.querySelector('#runSim'),
      routeControls: !!document.querySelector('#solve'),
      labVersion: document.querySelector('h1 small').textContent,
      v38Panel: typeof window.TIDEBREAK_LAB_V38 === 'object',
      objects: api.getWorldObjects().length,
      boundary: api.getBoundaryAnalysis().boundary,
      performance: api.getPerformance()
    };
  });
  assert.equal(labState.runtimeApi, true, 'Development Lab must connect to the live game editor API');
  assert.equal(labState.v38Panel, true, '0.0.3.9 diagnostics panel must initialize');
  assert.ok(labState.objects >= 150, 'Object inspector must expose all gameplay objects');
  assert.equal(labState.boundary.triggerMargin, 25, 'Boundary must use the 25 WU crossing margin');
  assert.ok(labState.performance.averageFrameMs >= 0, 'Performance telemetry must be available');
  assert.deepEqual(labState.world, { width: 25000, height: 4800 });
  assert.ok(labState.platforms >= 30, 'Development Lab must read actual runtime platforms');
  const replayState = await labPage.evaluate(() => {
    const api = document.querySelector('#runtime').contentWindow.TIDEBREAK_EDITOR;
    const result = api.runProductionReplay(Array.from({length:12},()=>({})), {sampleEvery:4});
    let capped = false;
    try { api.runProductionReplay(Array.from({length:3601},()=>({}))); } catch (error) { capped = /1–3600 frames/.test(error.message); }
    return {engine:result.engine,framesRun:result.framesRun,samples:result.samples.length,capped,finalMode:result.final.mode};
  });
  assert.equal(replayState.engine, 'production-update/physics', 'Replay must use the production engine');
  assert.equal(replayState.framesRun, 12, 'Replay must execute the requested fixed frame count');
  assert.equal(replayState.samples, 4, 'Replay must return bounded telemetry samples');
  assert.equal(replayState.capped, true, 'Replay must reject traces longer than 3,600 frames');
  const boundaryReplay = await labPage.evaluate(() => {
    const api = document.querySelector('#runtime').contentWindow.TIDEBREAK_EDITOR;
    const frames = Array.from({length:60},(_,i)=>({left:i<30}));
    const result = api.runProductionReplay(frames,{sampleEvery:10});
    return {x:result.final.player.x,events:api.getEvents().map(e=>e.type),boundary:api.getBoundaryAnalysis()};
  });
  assert.ok(Math.abs(boundaryReplay.x-100)<1, 'Crossing the west boundary must fade and return the player to the opening anchor');
  assert.ok(boundaryReplay.events.includes('boundary-respawn'), 'Boundary respawn must be recorded in the event log');
  // Exercise an actual runtime edit in this isolated browser context.
  await labPage.locator('#objectList button').first().click();
  const beforeEdit = await labPage.locator('#x').inputValue();
  await labPage.locator('#x').fill(String(Number(beforeEdit) + 5));
  await labPage.locator('#apply').click();
  const afterEdit = await labPage.evaluate(() => {
    const api = document.querySelector('#runtime').contentWindow.TIDEBREAK_EDITOR;
    return api.getLayout().platforms[0].x;
  });
  assert.equal(afterEdit, Number(beforeEdit) + 5, 'Development Lab edits must reach the actual runtime layout');
  await labPage.locator('#validate').click();
  assert.ok((await labPage.locator('#validation').textContent()).includes('PLACEMENT AUDIT'), 'Lab must invoke runtime placement validation');
  await labPage.locator('[data-tab="physics"]').click();
  await labPage.locator('#runSim').click();
  assert.ok((await labPage.locator('#simResult').textContent()).includes('FINAL POSITION'), 'Physics sandbox must execute and report a simulation');
  await labPage.locator('[data-tab="routes"]').click();
  await labPage.locator('#rx').fill('100');
  await labPage.locator('#ry').fill('1498');
  await labPage.locator('#gx').fill('130');
  await labPage.locator('#gy').fill('1498');
  await labPage.locator('#rframes').fill('60');
  await labPage.locator('#solve').click();
  await labPage.waitForFunction(() => document.querySelector('#routeResult')?.textContent.includes('ROUTE FOUND') || document.querySelector('#routeResult')?.textContent.includes('NO SAFE TRAJECTORY'), null, { timeout: 12000 });
  assert.ok((await labPage.locator('#routeResult').textContent()).includes('ROUTE FOUND'), 'Route solver must find the deliberately adjacent supported landing');
  await labPage.locator('#v38-toggle').click();
  await labPage.locator('[data-view="objects"]').click();
  assert.ok(await labPage.locator('#v38-object option').count() >= 150, 'Expanded inspector must list gameplay and environmental objects');
  await labPage.locator('[data-view="bounds"]').click();
  assert.equal(await labPage.locator('#v38-boundary-map').count(), 1, 'Boundary view must render its mini-map');
  await labPage.screenshot({ path: 'artifacts/tidebreak-development-lab.png', fullPage: true });
  assert.deepEqual(errors, [], 'Development Lab should not emit uncaught page errors');
  await labPage.close();
  await desktop.close();
} finally {
  await browser.close();
}
