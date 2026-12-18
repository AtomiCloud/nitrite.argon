// Run independent scene render processes with bounded CPU/memory use.
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { rigs } from '../../design/landing-v5/rigs.mjs';
const scenes = Object.keys(rigs),
  jobs = Number(process.env.LANDING_JOBS ?? 4);
const requested = process.argv.slice(2),
  reportOnly = requested.length === 1 && requested[0] === '--report',
  selected = reportOnly ? [] : requested.length ? requested : scenes;
if (new Set(selected).size !== selected.length || selected.some(scene => !scenes.includes(scene)))
  throw new Error('Expected unique scene names');
if (!Number.isInteger(jobs) || jobs < 1 || jobs > 8) throw new Error('LANDING_JOBS must be 1..8');
let index = 0;
const statuses = [];
await Promise.all(
  Array.from({ length: jobs }, async () => {
    while (index < selected.length) {
      const scene = selected[index++];
      const child = Bun.spawn(['direnv', 'exec', '.', 'bun', 'scripts/brand/check-landing-v5.mjs', scene], {
        stdout: 'inherit',
        stderr: 'inherit',
      });
      statuses.push({ scene, exitCode: await child.exited });
    }
  }),
);
const suffix = process.env.LANDING_PROBE === '1' ? '-probe' : '';
const reports = await Promise.all(
  (suffix ? selected : scenes).map(async scene =>
    JSON.parse(await readFile(`docs/screens/landing-v5/${scene}-summary${suffix}.json`, 'utf8')),
  ),
);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
let sourceBinding = true;
for (const report of reports)
  for (const result of report.scenes) {
    const root = `public/brand/landing-lottie/${result.scene}`;
    sourceBinding &&= result.animationSha256 === sha(await readFile(`${root}/animation.json`));
    for (const [file, hash] of Object.entries(result.assetsSha256))
      sourceBinding &&= hash === sha(await readFile(`${root}/${file}`));
  }
const compatibleReports = reports.every(
  result =>
    JSON.stringify(result.criteria) === JSON.stringify(reports[0].criteria) &&
    result.scenes.every(
      scene => typeof scene.totals.enclosedJointGapPixels === 'number' && scene.totals.frames === 301,
    ),
);
const displaySizes = JSON.parse(await readFile('design/landing-v5/display-sizes.json', 'utf8'));
const displayBinding = reports.every(report =>
  report.scenes.every(result => {
    const measured = displaySizes[result.device].scenes[result.scene];
    return result.renderSize[0] === measured.width && result.renderSize[1] === measured.height;
  }),
);
const report = {
  criteria: reports[0].criteria,
  compatibleReports,
  probe: !!suffix,
  sourceBinding,
  displayBinding,
  pass:
    !suffix &&
    sourceBinding &&
    displayBinding &&
    compatibleReports &&
    statuses.every(s => s.exitCode === 0) &&
    reports.every(r => r.pass),
  scenes: reports.flatMap(r => r.scenes),
};
await writeFile(`docs/screens/landing-v5/check-report${suffix}.json`, JSON.stringify(report, null, 2) + '\n');
console.log(
  JSON.stringify({
    pass: report.pass,
    probe: report.probe,
    scenes: report.scenes.map(s => ({
      scene: s.scene,
      device: s.device,
      qualityPass: s.qualityPass,
      frames: s.totals.frames,
    })),
  }),
);
if (!report.pass) process.exitCode = 1;
