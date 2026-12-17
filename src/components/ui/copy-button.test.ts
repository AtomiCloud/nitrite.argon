import { NextIntlClientProvider } from 'next-intl';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
import { CopyButton } from './copy-button';

const render = (props: { value: string; label?: string }, locale: 'en' | 'ms' | 'zh' = 'en') =>
  renderToStaticMarkup(
    createElement(NextIntlClientProvider, {
      locale,
      messages: { en, ms, zh }[locale],
      children: createElement(CopyButton, props),
    }),
  );

describe('CopyButton', () => {
  it('starts idle, named after what it copies, with an empty live region', () => {
    // Arrange / Act
    const html = render({ value: 'KTM-1', label: 'Copy ticket number' });
    // Assert
    expect(html).toContain('aria-label="Copy ticket number"');
    expect(html).toContain('data-slot="copy-button"');
    expect(html).not.toContain('data-copied');
    expect(html).toContain('role="status"');
    expect(html).not.toContain('Copied');
  });

  it('falls back to a translated "Copy" name', () => {
    // Arrange / Act / Assert
    expect(render({ value: 'x' })).toContain('aria-label="Copy"');
    expect(render({ value: 'x' }, 'ms')).toContain('aria-label="Salin"');
    expect(render({ value: 'x' }, 'zh')).toContain('aria-label="复制"');
  });

  it('has the ui strings in every language (no English in ms/zh)', () => {
    // Arrange
    const copied = [en.ui.copied, ms.ui.copied, zh.ui.copied];
    // Act
    const unique = new Set(copied);
    // Assert
    expect(unique.size).toBe(3);
  });
});
