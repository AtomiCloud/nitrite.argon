import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Badge } from './badge';
import { Select, SelectTrigger, SelectValue } from './select';
import { SEGMENT_FITS, ToggleGroup, ToggleGroupItem } from './toggle-group';

/** The class list of the first element marked `data-slot={slot}` in some static markup. */
const classesOf = (html: string, slot: string) =>
  (html.match(new RegExp(`data-slot="${slot}"[^>]*class="([^"]*)"`)) ??
    html.match(new RegExp(`class="([^"]*)"[^>]*data-slot="${slot}"`)))![1]!.split(' ');

const segment = (className?: string) =>
  classesOf(
    renderToStaticMarkup(
      h(ToggleGroup, { type: 'single', variant: 'outline' }, h(ToggleGroupItem, { value: 'm', className }, 'M')),
    ),
    'toggle-group-item',
  );
const trigger = (className?: string, size?: 'sm' | 'default') =>
  classesOf(
    renderToStaticMarkup(
      h(Select, null, h(SelectTrigger, { className, size }, h(SelectValue, { placeholder: 'Pick' }))),
    ),
    'select-trigger',
  );

describe('sizes of shared controls that may hold long words', () => {
  it('a segment keeps the size its caller gives it unless it opts into fitting long words', () => {
    // Arrange / Act
    const fixed = segment('h-12 flex-1');
    const fits = segment(SEGMENT_FITS);
    // Assert
    expect(fixed).toContain('h-12');
    expect(fixed.some(c => c.includes('h-auto') || c.includes('whitespace-normal'))).toBe(false);
    expect(fits).toEqual(expect.arrayContaining(['h-auto', 'min-h-11', 'min-w-0', 'shrink', 'whitespace-normal']));
    expect(fits).not.toContain('h-11');
    expect(fits).not.toContain('whitespace-nowrap');
  });

  it('a select is the field height at least, grows when its value wraps, and a caller floor wins', () => {
    // Arrange / Act
    const base = trigger();
    const compact = trigger('min-h-11 md:min-h-9');
    const small = trigger(undefined, 'sm');
    // Assert
    expect(base).toContain('min-h-(--field-h)');
    expect(base).not.toContain('whitespace-nowrap');
    expect(compact).toContain('min-h-11');
    expect(compact).not.toContain('min-h-(--field-h)');
    expect(small).toEqual(expect.arrayContaining(['data-[size=sm]:h-8', 'data-[size=sm]:whitespace-nowrap']));
  });

  it('a badge is still 24px tall at rest and wraps only when its row is narrower than it', () => {
    // Arrange / Act
    const badge = classesOf(renderToStaticMarkup(h(Badge, null, 'Paid')), 'badge');
    // Assert
    expect(badge).toEqual(expect.arrayContaining(['min-h-6', 'py-0.5', 'max-w-full']));
    expect(badge).not.toContain('whitespace-nowrap');
  });
});
