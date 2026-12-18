import { chromium } from '@playwright/test';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const require = createRequire(import.meta.url);
const sharp = createRequire(require.resolve('next/package.json'))('sharp');
const phase = process.argv[2] ?? 'before';
if (!['before', 'after'].includes(phase)) throw new Error('Expected before or after');
const url =
  process.env.LANDING_URL ?? (phase === 'before' ? 'https://staging.snatcherseal.com' : 'http://localhost:3220');
const root = process.env.LANDING_EVIDENCE_DIR ?? 'docs/screens/landing-v4';
const scenes = ['hero', 'pick', 'relax', 'watch', 'catch', 'inbox', 'why', 'cta'];
const selectedScene = process.argv[3];
if (selectedScene && !scenes.includes(selectedScene)) throw new Error(`Unknown scene: ${selectedScene}`);
await mkdir(root, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });
const observations = [];
try {
  for (const [device, width, height] of [
    ['desktop', 1280, 900],
    ['phone', 390, 844],
  ]) {
    for (const scene of scenes) {
      if (selectedScene && selectedScene !== scene) continue;
      const context = await browser.newContext({
        viewport: { width, height },
        reducedMotion: phase === 'after' ? 'reduce' : 'no-preference',
        recordVideo: { dir: `${root}/raw`, size: { width, height } },
      });
      const videoStarted = performance.now();
      let trimFrom = 0;
      const page = await context.newPage();
      await page.goto(url, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const art = page.locator(`.landing-art[data-scene="${scene}"]:visible`);
      await art.scrollIntoViewIfNeeded();
      await art.locator('img:visible').evaluateAll(images => Promise.all(images.map(i => i.decode())));
      if (scene === 'hero' && device === 'phone') {
        await page.evaluate(() => scrollTo(0, 0));
        await page.screenshot({ path: `${root}/${phase}-fold-phone.png` });
      }
      if (phase === 'after') {
        // Isolate the rig from unrelated page-entry animations retriggered by
        // this capture's reduced-motion preference switch.
        await page.addStyleTag({ content: '.page-enter { animation: none !important; }' });
        // Finish navigation/scroll compositing while the settled still is shown.
        // Keep the handoff and full entrance; trim only the navigation lead-in.
        await page.waitForTimeout(500);
        trimFrom = Math.max(0, (performance.now() - videoStarted) / 1000 - 0.05);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.waitForFunction(el => el.dataset.lottieState === 'playing', await art.elementHandle());
      }
      let sourceBinding = {};
      if (phase === 'after') {
        const directory = 'public/brand/landing-lottie/' + scene;
        const animation = await readFile(directory + '/animation.json');
        const digest = bytes => createHash('sha256').update(bytes).digest('hex');
        const assetsSha256 = {};
        for (const asset of JSON.parse(animation).assets)
          assetsSha256[asset.p] = digest(await readFile(directory + '/' + asset.p));
        sourceBinding = { animationSha256: digest(animation), assetsSha256 };
      }
      observations.push({
        scene,
        device,
        ...sourceBinding,
        animations: await art.evaluate(el =>
          el.getAnimations({ subtree: true }).map(a => ({
            name: a.animationName,
            duration: a.effect.getTiming().duration,
            target: a.effect.target?.getAttribute('data-part') ?? a.effect.target?.getAttribute('class'),
          })),
        ),
      });
      const frames = [];
      const count = phase === 'after' ? 12 : 9;
      const columns = phase === 'after' ? 4 : 3;
      for (let n = 0; n < count; n++) {
        if (n) await page.waitForTimeout(phase === 'after' ? 1100 : 1050);
        // Element screenshots can resize Chromium's capture surface and flash
        // gray in its simultaneous screencast. Crop a normal viewport instead.
        const box = await art.boundingBox();
        const left = Math.max(0, Math.floor(box.x));
        const top = Math.max(0, Math.floor(box.y));
        const frame = await page.screenshot();
        const tile = await sharp(frame)
          .extract({
            left,
            top,
            width: Math.min(Math.floor(box.width), width - left),
            height: Math.min(Math.floor(box.height), height - top),
          })
          .resize(320, 214, { fit: 'contain', background: '#fffdf9' })
          .png()
          .toBuffer();
        frames.push({ input: tile, left: (n % columns) * 320, top: Math.floor(n / columns) * 214 });
      }
      if (phase === 'after') {
        const range = await art.getAttribute('data-loop-range');
        if (range !== '60:240') throw new Error(`${scene} ${device} did not enter its idle loop: ${range}`);
        observations.at(-1).idleRange = range;
      }
      await sharp({ create: { width: columns * 320, height: 642, channels: 4, background: '#fffdf9' } })
        .composite(frames)
        .png()
        .toFile(`${root}/${phase}-${scene}-${device}-filmstrip.png`);
      const video = page.video();
      await context.close();
      const destination = `${root}/${phase}-${scene}-${device}.webm`;
      if (phase === 'after') {
        const raw = `${root}/raw/${phase}-${scene}-${device}.webm`;
        await video.saveAs(raw);
        await run(process.env.PW_FFMPEG_PATH ?? 'ffmpeg', [
          '-hide_banner',
          '-loglevel',
          'error',
          '-i',
          raw,
          '-ss',
          trimFrom.toFixed(3),
          '-an',
          '-c:v',
          'libvpx-vp9',
          '-deadline',
          'realtime',
          '-cpu-used',
          '5',
          '-crf',
          '30',
          '-b:v',
          '0',
          '-y',
          destination,
        ]);
        await unlink(raw);
      } else await video.saveAs(destination);
      await video.delete();
      process.stdout.write(`${phase} ${scene} ${device}\n`);
    }
  }
  const observationsPath = `${root}/${phase}-observations.json`;
  let previous = [];
  if (selectedScene) {
    try {
      previous = JSON.parse(await readFile(observationsPath, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  const merged = [...previous.filter(item => item.scene !== selectedScene), ...observations];
  await writeFile(observationsPath, JSON.stringify(merged, null, 2) + '\n');
} finally {
  await browser.close();
}
