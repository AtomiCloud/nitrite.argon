import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button, buttonVariants } from './button';

const render = (props: Record<string, unknown>, label = 'Save') =>
  renderToStaticMarkup(createElement(Button, props, label));

describe('Button loading', () => {
  it('is busy and disabled, and shows its busy layer with the loader', () => {
    // Arrange / Act
    const html = render({ loading: true });
    // Assert
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('disabled=""');
    expect(html).toContain('data-loading="true"');
    expect(html).toContain('data-slot="button-spinner"');
  });

  it('busy shows the brand loader (the ball on the sea), not a spinning ring', () => {
    // Arrange / Act
    const html = render({ loading: true });
    const busy = html.slice(html.indexOf('data-slot="button-busy"'));
    // Assert
    expect(busy).toContain('data-brand-loader="inline"');
    expect(busy).toMatch(/<svg[^>]*aria-hidden="true"[^>]*data-slot="button-spinner"/);
    expect(html).not.toContain('animate-spin');
  });

  it('renders idle and busy content stacked in one cell, so the width is the larger of the two', () => {
    // Arrange / Act
    const html = render({ loading: false, loadingLabel: 'Saving…' });
    // Assert
    expect(html).toContain('data-slot="button-idle"');
    expect(html).toContain('data-slot="button-busy"');
    expect(html).toContain('inline-grid');
    expect(html).toContain('Saving…');
    expect(html).toContain('Save');
  });

  it('hides the inactive layer from assistive tech and from tab order', () => {
    // Arrange / Act
    const idle = render({ loading: false });
    const busy = render({ loading: true });
    // Assert: idle state hides the busy layer; busy state hides the idle layer
    expect(idle).toMatch(/data-slot="button-busy"[^>]*aria-hidden="true"/);
    expect(idle).not.toMatch(/data-slot="button-idle"[^>]*aria-hidden/);
    expect(busy).toMatch(/data-slot="button-idle"[^>]*aria-hidden="true"/);
    expect(busy).toMatch(/data-slot="button-idle"[^>]*inert/);
    expect(busy).not.toMatch(/data-slot="button-busy"[^>]*aria-hidden/);
  });

  it('swaps a leading icon for the loader in the busy layer and keeps a trailing icon', () => {
    // Arrange
    const lead = createElement('svg', { 'data-testid': 'lead' });
    const trail = createElement('svg', { 'data-testid': 'trail' });
    // Act
    const html = renderToStaticMarkup(createElement(Button, { loading: true }, lead, 'Go', trail));
    const busy = html.slice(html.indexOf('data-slot="button-busy"'));
    const idle = html.slice(html.indexOf('data-slot="button-idle"'), html.indexOf('data-slot="button-busy"'));
    // Assert
    expect(idle).toContain('data-testid="lead"');
    expect(busy).not.toContain('data-testid="lead"');
    expect(busy).toContain('data-testid="trail"');
    expect(busy).toContain('button-spinner');
  });

  it('is a plain button when the prop is left out (no stacked layers)', () => {
    // Arrange / Act
    const html = render({});
    // Assert
    expect(html).not.toContain('button-busy');
    expect(html).not.toContain('button-spinner');
    expect(html).not.toContain('aria-busy');
    expect(html).not.toContain('disabled=""');
  });

  it('busyDisables={false}: stays visibly busy but pressable (a full-page hop that can be retried)', () => {
    // Arrange / Act
    const html = render({ loading: true, busyDisables: false });
    // Assert
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('data-loading="true"');
    expect(html).not.toContain('disabled=""');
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
