import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('ships an opaque 180px RGB home-screen icon', () => {
  const icon = readFileSync(join(process.cwd(), 'src/app/apple-icon.png'));
  // PNG IHDR width, height and colour type (2 is RGB with no alpha).
  expect([icon.readUInt32BE(16), icon.readUInt32BE(20), icon[25]]).toEqual([180, 180, 2]);
});

it.each([360, 720, 1080])('keeps distinct worried and resting faces at %i px', width => {
  const pose = (mood: string) => readFileSync(join(process.cwd(), 'public/brand/seal', `${mood}-${width}.webp`));
  expect(pose('worried').equals(pose('sleepy'))).toBe(false);
});
