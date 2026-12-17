import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ROW_PHONE_AREAS, rowCellClass, type RowArea } from './row-layout';

const CELL_AREAS: RowArea[] = ['lead', 'title', 'sub', 'meta', 'tags', 'value', 'actions'];

describe('row-grid phone areas', () => {
  it('matches the row-grid utility in globals.css', () => {
    // arrange
    const css = readFileSync(new URL('../../app/globals.css', import.meta.url), 'utf8');
    const block = css.slice(css.indexOf('@utility row-grid'));
    const expected = ROW_PHONE_AREAS.map(r => `'${r.join(' ')}'`);

    // act
    const start = block.indexOf('grid-template-areas:');
    const template = block.slice(start, block.indexOf(';', start));

    // assert
    for (const line of expected) expect(template).toContain(line);
  });

  it('gives every cell area a named slot in the phone template', () => {
    // arrange
    const named = new Set<string>(ROW_PHONE_AREAS.flat());

    // act
    const missing = CELL_AREAS.filter(a => !named.has(a));

    // assert
    expect(missing).toEqual([]);
  });
});

describe('rowCellClass', () => {
  it('places a cell in its phone area only below the desktop breakpoint', () => {
    // arrange
    const area: RowArea = 'tags';

    // act
    const cls = rowCellClass({ area });

    // assert
    expect(cls).toContain('max-lg:[grid-area:tags]');
    expect(cls).not.toMatch(/(^|\s)\[grid-area/);
  });

  it('hides desktop-only cells on phones', () => {
    // arrange / act
    const cls = rowCellClass({ area: 'none' });

    // assert
    expect(cls).toContain('max-lg:hidden');
  });

  it('right-aligns numbers with tabular figures', () => {
    // arrange / act
    const cls = rowCellClass({ area: 'value', align: 'end' });

    // assert
    expect(cls).toContain('tabular');
    expect(cls).toContain('lg:text-right');
  });

  it('lifts interactive cells above the stretched row link', () => {
    // arrange / act
    const plain = rowCellClass({ area: 'title' });
    const interactive = rowCellClass({ area: 'actions', interactive: true });

    // assert
    expect(plain).not.toContain('z-[1]');
    expect(interactive).toContain('relative z-[1]');
    expect(interactive).toContain('max-lg:[&>*]:min-h-11');
  });
});
