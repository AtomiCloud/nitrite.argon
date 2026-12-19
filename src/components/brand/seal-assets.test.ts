import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('ships an opaque 180px RGB home-screen icon', () => {
  const icon = readFileSync(join(process.cwd(), 'src/app/apple-icon.png'));
  expect(icon.length).toBeLessThanOrEqual(20_000);
  // PNG IHDR width, height and colour type (2 is RGB with no alpha).
  expect([icon.readUInt32BE(16), icon.readUInt32BE(20), icon[25]]).toEqual([180, 180, 2]);
});

it('ships a 96px palette favicon within 6 kB', () => {
  const icon = readFileSync(join(process.cwd(), 'src/app/icon.png'));
  expect([icon.readUInt32BE(16), icon.readUInt32BE(20), icon[25]]).toEqual([96, 96, 3]);
  expect(icon.length).toBeLessThanOrEqual(6000);
});

const brand = join(process.cwd(), 'public/brand');
function checkArt(path: string, width: number, budget: number) {
  const data = readFileSync(join(brand, path));
  expect(data.length, path).toBeLessThanOrEqual(budget);
  expect(data.toString('ascii', 4, 12)).toBe('ftypavif');
  expect(data.readUInt32BE(data.indexOf('ispe') + 8)).toBe(width);
  expect(data.includes('auxl')).toBe(true);
  return data;
}

it('fits the responsive step and lazy FAQ budgets', () => {
  for (const step of [1, 2, 3, 4, 5]) {
    checkArt(`step${step}-v2-480.avif`, 480, 25_000);
    checkArt(`step${step}-v2-960.avif`, 960, 60_000);
  }
  const faq = join(brand, 'faq');
  for (const name of readdirSync(faq)) expect(readFileSync(join(faq, name)).length, name).toBeLessThanOrEqual(12_000);
});

it.each([
  [360, 20_000],
  [720, 40_000],
  [1080, 60_000],
])('keeps distinct worried and resting faces at %i px', (width, budget) => {
  const pose = (mood: string) => checkArt(`seal/${mood}-v2-${width}.avif`, width, budget);
  expect(pose('idle').equals(pose('wave'))).toBe(false);
  expect(pose('worried').equals(pose('sleepy'))).toBe(false);
});
