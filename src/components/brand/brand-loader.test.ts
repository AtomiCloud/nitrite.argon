import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { isSameTabClick } from '@/components/shell/pending-link';
import { BrandLoader, LoaderBlock } from './brand-loader';

const click = (over: Partial<Parameters<typeof isSameTabClick>[0]> = {}) => ({
  defaultPrevented: false,
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...over,
});

describe('BrandLoader', () => {
  it('is decoration only: hidden from assistive tech and never focusable', () => {
    // Arrange / Act
    const html = renderToStaticMarkup(createElement(BrandLoader, { className: 'size-4' }));
    // Assert
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
    expect(html).toContain('data-brand-loader="inline"');
    expect(html).toContain('class="brand-loader overflow-hidden size-4"');
  });

  it('is the painted seal on the sea, never a spinning ring', () => {
    // Arrange / Act
    const html = renderToStaticMarkup(createElement(BrandLoader));
    // Assert
    expect(html).toContain('/brand/logo-48.webp');
    expect(html).toContain('brand-loader-sea');
    expect(html).not.toMatch(/spin/);
  });

  it('the section size adds the sky-blue sea and a back wave', () => {
    // Arrange / Act
    const html = renderToStaticMarkup(createElement(BrandLoader, { size: 'section' }));
    // Assert
    expect(html).toContain('data-brand-loader="section"');
    expect(html).toContain('brand-loader-sea-back');
    expect(html).toContain('/brand/logo-96.webp');
    expect(html).toContain('var(--sky)');
  });

  it('LoaderBlock says its words as a status', () => {
    // Arrange / Act
    const html = renderToStaticMarkup(createElement(LoaderBlock, { label: 'Loading payments' }));
    // Assert
    expect(html).toContain('role="status"');
    expect(html).toContain('Loading payments');
    expect(html).toContain('data-brand-loader="section"');
  });
});

describe('isSameTabClick (PendingLink goes busy only when this tab navigates)', () => {
  it('a plain left click navigates this tab', () => {
    expect(isSameTabClick(click())).toBe(true);
  });

  it.each([
    ['cmd/ctrl click (new tab)', { metaKey: true }],
    ['ctrl click', { ctrlKey: true }],
    ['shift click (new window)', { shiftKey: true }],
    ['alt click (download)', { altKey: true }],
    ['middle click', { button: 1 }],
    ['already handled', { defaultPrevented: true }],
  ])('%s does not', (_name, over) => {
    expect(isSameTabClick(click(over))).toBe(false);
  });
});

/** Every source file under src, as [path, text]. */
function sources(dir = 'src'): [string, string][] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(d => d.isFile() && /\.(tsx?|css)$/.test(d.name) && !/\.test\.tsx?$/.test(d.name))
    .map(d => {
      const p = join(d.parentPath, d.name);
      return [p, readFileSync(p, 'utf8')];
    });
}

describe('no generic spinner and no busy pointer anywhere (the owner: "dont make the pointer spin")', () => {
  const files = sources();

  it('finds the sources', () => {
    expect(files.length).toBeGreaterThan(100);
  });

  it('never sets a progress or wait cursor', () => {
    const hits = files.filter(([, t]) => /cursor:\s*(progress|wait)|cursor-(progress|wait)/.test(t)).map(([p]) => p);
    expect(hits).toEqual([]);
  });

  it('never uses a spinning lucide loader or animate-spin', () => {
    const hits = files
      .filter(([, t]) => /\banimate-spin\b|\bLoader2(Icon)?\b|\bLoaderCircle\b|\bLoaderIcon\b/.test(t))
      .map(([p]) => p);
    expect(hits).toEqual([]);
  });
});
