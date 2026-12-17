/**
 * Screenshot environment only: gives the capture browser a Simplified Chinese font at the OS level.
 *
 * Hosts like CI runners and Nix shells ship no Han font, so Chinese stills come out as empty squares even
 * though real phones and desktops (PingFang SC, Microsoft YaHei, Noto Sans CJK SC …) render it. The app
 * itself relies on those system fonts (see the font stacks in src/app/globals.css); nothing here ships.
 *
 * Unpacks the Noto Sans SC WOFF subsets from the `@fontsource/noto-sans-sc` dev dependency into plain TTFs
 * and writes a fontconfig file that lists them. Chromium reads FONTCONFIG_FILE, so the pages are the ordinary
 * app, no injected CSS:
 *
 *   FONTCONFIG_FILE=$(bun tests/support/capture-fonts.ts) FAQ_SHOTS=after pnpm exec playwright test ...
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';

/** WOFF 1 -> sfnt (TTF/OTF): the tables are plain zlib streams, so this needs no font library. */
export function woffToSfnt(woff: Buffer): Buffer {
  if (woff.toString('latin1', 0, 4) !== 'wOFF') throw new Error('not a WOFF 1 file');
  const flavor = woff.readUInt32BE(4);
  const numTables = woff.readUInt16BE(12);
  const tables = Array.from({ length: numTables }, (_, i) => {
    const o = 44 + i * 20;
    const [offset, compLength, origLength, checksum] = [4, 8, 12, 16].map(d => woff.readUInt32BE(o + d));
    const data =
      compLength < origLength
        ? inflateSync(woff.subarray(offset, offset + compLength))
        : woff.subarray(offset, offset + origLength);
    return { tag: woff.subarray(o, o + 4), checksum, data };
  });
  tables.sort((a, b) => Buffer.compare(a.tag, b.tag));
  const head = 12 + numTables * 16;
  let at = head;
  const records = tables.map(t => {
    const rec = { ...t, offset: at };
    at += Math.ceil(t.data.length / 4) * 4;
    return rec;
  });
  const out = Buffer.alloc(at);
  out.writeUInt32BE(flavor, 0);
  out.writeUInt16BE(numTables, 4);
  const entrySelector = Math.floor(Math.log2(numTables));
  out.writeUInt16BE(2 ** entrySelector * 16, 6);
  out.writeUInt16BE(entrySelector, 8);
  out.writeUInt16BE(numTables * 16 - 2 ** entrySelector * 16, 10);
  records.forEach((r, i) => {
    const o = 12 + i * 16;
    r.tag.copy(out, o);
    out.writeUInt32BE(r.checksum, o + 4);
    out.writeUInt32BE(r.offset, o + 8);
    out.writeUInt32BE(r.data.length, o + 12);
    r.data.copy(out, r.offset);
  });
  return out;
}

export function prepareCjkFonts(root = join(tmpdir(), 'argon-capture-fonts')): string {
  const src = join(process.cwd(), 'node_modules/@fontsource/noto-sans-sc/files');
  const dir = join(root, 'fonts');
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(src).filter(n => /-(400|700)-normal\.woff$/.test(n))) {
    writeFileSync(join(dir, f.replace(/\.woff$/, '.ttf')), woffToSfnt(readFileSync(join(src, f))));
  }
  const conf = join(root, 'fonts.conf');
  writeFileSync(
    conf,
    `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>${dir}</dir>
  <cachedir>${join(root, 'cache')}</cachedir>
</fontconfig>
`,
  );
  return conf;
}

if (import.meta.main) console.log(prepareCjkFonts());
