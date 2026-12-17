import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button, buttonVariants } from './button';

const render = (props: Record<string, unknown>, label = 'Save') =>
  renderToStaticMarkup(createElement(Button, props, label));

describe('Button loading', () => {
  it('is busy and disabled, with a spinner before the label', () => {
    // Arrange / Act
    const html = render({ loading: true });
    // Assert
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('disabled=""');
    expect(html).toContain('data-loading="true"');
    expect(html).toContain('data-slot="button-spinner"');
    expect(html.indexOf('button-spinner')).toBeLessThan(html.indexOf('Save'));
  });

  it('is a normal button without the prop or with loading={false}', () => {
    // Arrange / Act
    const plain = render({});
    const off = render({ loading: false });
    // Assert
    for (const html of [plain, off]) {
      expect(html).not.toContain('aria-busy');
      expect(html).not.toContain('button-spinner');
      expect(html).not.toContain('disabled=""');
    }
  });

  it('stays disabled when the caller disables it, even if it is not loading', () => {
    // Arrange / Act
    const html = render({ disabled: true });
    // Assert
    expect(html).toContain('disabled=""');
    expect(html).not.toContain('data-loading');
  });

  it('ignores loading with asChild (a Slot takes exactly one child)', () => {
    // Arrange
    const el = createElement(Button, { asChild: true, loading: true }, createElement('a', { href: '/x' }, 'Go'));
    // Act
    const html = renderToStaticMarkup(el);
    // Assert
    expect(html.startsWith('<a')).toBe(true);
    expect(html).not.toContain('button-spinner');
    expect(html).not.toContain('aria-busy');
  });
});

describe('buttonVariants', () => {
  const FILLED = ['default', 'catch', 'destructive', 'outline', 'secondary'] as const;

  it.each(FILLED)('%s turns into a solid grey fill when disabled, not a faded copy', variant => {
    // Arrange / Act
    const cls = buttonVariants({ variant });
    // Assert
    expect(cls).toContain('disabled:not-data-[loading=true]:bg-muted');
    expect(cls).toContain('disabled:not-data-[loading=true]:text-muted-foreground');
    expect(cls).not.toContain('opacity-60');
  });

  it('keeps small buttons at a 44px phone target and compact on desktop', () => {
    // Arrange / Act
    const sm = buttonVariants({ size: 'sm' });
    const iconSm = buttonVariants({ size: 'icon-sm' });
    // Assert
    expect(sm).toContain('h-11');
    expect(sm).toContain('md:h-9');
    expect(iconSm).toContain('size-11');
    expect(iconSm).toContain('md:size-9');
  });

  it('shows focus as a 2px ink outline, not a faded ring', () => {
    // Arrange / Act
    const cls = buttonVariants({});
    // Assert
    expect(cls).toContain('focus-visible:outline-2');
    expect(cls).toContain('focus-visible:outline-ink');
    expect(cls).not.toContain('focus-visible:ring-');
  });

  it('puts the big CTA on a 4px edge that presses 4px', () => {
    // Arrange / Act
    const lg = buttonVariants({ size: 'lg', variant: 'catch' });
    // Assert
    expect(lg).toContain('shadow-[0_4px_0_0_var(--catch-deep)]');
    expect(lg).toContain('active:translate-y-[4px]');
  });
});
