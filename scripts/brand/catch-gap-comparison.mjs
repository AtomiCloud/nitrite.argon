// Reproduce the labelled historical/current gap comparison from exact checked pixels.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { sharp, enclosedJointGaps } from './landing-v5-image.mjs';

const root = 'docs/screens/landing-v5';
const beforeFile = root + '/regressions/rejected-before-catch-gap-raw-400pct.png';
const fixture = JSON.parse(await readFile(root + '/regressions/rejected-before-catch-gap.json', 'utf8'));
const reports = await Promise.all(
  ['desktop', 'phone'].map(device => readFile(root + '/catch-' + device + '-frames.json', 'utf8').then(JSON.parse)),
);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const directory = 'public/brand/landing-lottie/catch';
for (const report of reports) {
  if (
    !report.pass ||
    report.probe ||
    report.rows.length !== 301 ||
    report.totals.jointMissingPixels !== 0 ||
    report.totals.enclosedJointGapPixels !== 0
  )
    throw new Error('Both complete current Catch reports must pass with zero gaps');
  if (report.animationSha256 !== digest(await readFile(directory + '/animation.json')))
    throw new Error('Stale Catch animation report');
  for (const [file, hash] of Object.entries(report.assetsSha256))
    if (hash !== digest(await readFile(directory + '/' + file))) throw new Error('Stale Catch asset: ' + file);
}
const current = reports[0],
  frame = fixture.frame;
const full = await sharp(
  'test-results/landing-v5-frames/catch/desktop/frame-' + String(frame).padStart(3, '0') + '.png',
)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
if (digest(full.data) !== current.rows[frame].rgbaSha256) throw new Error('Current frame pixels differ from report');
const rectangle = fixture.crop.sourceRectangle;
const crop = await sharp(full.data, { raw: { width: full.info.width, height: full.info.height, channels: 4 } })
  .extract(rectangle)
  .raw()
  .toBuffer();
const before = await sharp(beforeFile)
  .resize(rectangle.width, rectangle.height, { kernel: 'nearest' })
  .ensureAlpha()
  .raw()
  .toBuffer();
const centers = fixture.regions.map(region =>
  region.center.map((value, index) => value - (index ? rectangle.top : rectangle.left)),
);
const oldGaps = enclosedJointGaps(before, rectangle.width, rectangle.height, centers, 48);
const newGaps = enclosedJointGaps(crop, rectangle.width, rectangle.height, centers, 48);
if (oldGaps.pixels !== fixture.enclosedJointGapPixels || newGaps.pixels !== 0)
  throw new Error('Expected rejected 79-pixel fixture and current zero-gap crop');
const afterFile = root + '/catch-gap-current-400pct.png';
await sharp(crop, { raw: { width: rectangle.width, height: rectangle.height, channels: 4 } })
  .resize(384, 384, { kernel: 'nearest' })
  .png()
  .toFile(afterFile);
const labels = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="768" height="58">' +
    '<rect width="768" height="58" fill="#fffdf9"/>' +
    '<text x="12" y="23" font-family="sans-serif" font-size="17" font-weight="bold" fill="#176b4c">CURRENT PR — PASS</text>' +
    '<text x="12" y="45" font-family="sans-serif" font-size="13" fill="#15294d">0 enclosed gap pixels; current PR artwork</text>' +
    '<text x="396" y="23" font-family="sans-serif" font-size="17" font-weight="bold" fill="#a53737">REJECTED BEFORE — FAIL</text>' +
    '<text x="396" y="45" font-family="sans-serif" font-size="13" fill="#15294d">79 enclosed gap pixels; archived fixture</text></svg>',
);
await sharp({ create: { width: 768, height: 442, channels: 4, background: '#fffdf9' } })
  .composite([
    { input: labels, left: 0, top: 0 },
    { input: afterFile, left: 0, top: 58 },
    { input: beforeFile, left: 384, top: 58 },
  ])
  .png()
  .toFile(root + '/catch-gap-before-after-400pct.png');
await writeFile(
  root + '/catch-gap-comparison.json',
  JSON.stringify(
    {
      scene: 'catch',
      device: 'desktop',
      frame,
      sourceRectangle: rectangle,
      zoom: 4,
      current: {
        verdict: 'PASS',
        file: 'catch-gap-current-400pct.png',
        animationSha256: current.animationSha256,
        assetsSha256: current.assetsSha256,
        frameRgbaSha256: current.rows[frame].rgbaSha256,
        cropRgbaSha256: digest(crop),
        jointMissingPixelsAcross602Frames: 0,
        enclosedJointGapPixelsAcross602Frames: 0,
        enclosedGapPixelsInThisCrop: newGaps.pixels,
      },
      rejectedBefore: {
        verdict: 'REJECTED_BEFORE',
        file: 'regressions/rejected-before-catch-gap-raw-400pct.png',
        fixture: 'regressions/rejected-before-catch-gap.json',
        enclosedGapPixelsInThisCrop: oldGaps.pixels,
      },
    },
    null,
    2,
  ) + '\n',
);
console.log('Current Catch crop: 0 gaps. Rejected historical fixture: 79 gaps. Matching rectangle/frame at 400%.');
