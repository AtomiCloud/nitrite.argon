import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { woffToSfnt } from './capture-fonts';

/** A minimal WOFF 1 with one table, to check the unpacking without a real font. */
function tinyWoff(tag: string, payload: Buffer, compress: boolean): Buffer {
  const data = compress ? deflateSync(payload) : payload;
  const padded = Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)]);
  const header = Buffer.alloc(44);
  header.write('wOFF', 0, 'latin1');
  header.writeUInt32BE(0x00010000, 4); // TrueType flavor
  header.writeUInt16BE(1, 12);
  const entry = Buffer.alloc(20);
  entry.write(tag, 0, 'latin1');
  entry.writeUInt32BE(44 + 20, 4);
  entry.writeUInt32BE(data.length, 8);
  entry.writeUInt32BE(payload.length, 12);
  entry.writeUInt32BE(0xabcdef01, 16);
  return Buffer.concat([header, entry, padded]);
}

describe('woffToSfnt', () => {
  it.each([true, false])(
    'restores a table (compressed: %s) into an sfnt with its tag, checksum and bytes',
    compress => {
      // arrange
      const payload = Buffer.from('hello cjk fonts, hello cjk fonts');
      const woff = tinyWoff('cmap', payload, compress);
      // act
      const sfnt = woffToSfnt(woff);
      // assert
      expect(sfnt.readUInt32BE(0)).toBe(0x00010000);
      expect(sfnt.readUInt16BE(4)).toBe(1);
      expect(sfnt.toString('latin1', 12, 16)).toBe('cmap');
      expect(sfnt.readUInt32BE(16)).toBe(0xabcdef01);
      const [offset, length] = [sfnt.readUInt32BE(20), sfnt.readUInt32BE(24)];
      expect(sfnt.subarray(offset, offset + length).equals(payload)).toBe(true);
    },
  );

  it('refuses anything that is not WOFF 1', () => {
    // arrange
    const notWoff = Buffer.from('OTTO....................................');
    // act
    const run = () => woffToSfnt(notWoff);
    // assert
    expect(run).toThrow(/not a WOFF/);
  });
});
