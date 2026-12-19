import { NextIntlClientProvider } from 'next-intl';
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Button, buttonVariants } from './button';

const Intl = NextIntlClientProvider as unknown as (p: {
  locale: string;
  messages: object;
  children?: ReactNode;
}) => ReactNode;
const withIntl = (node: ReactNode) =>
  renderToStaticMarkup(createElement(Intl, { locale: 'en', messages: { busy: { working: 'Working…' } } }, node));
const render = (props: Record<string, unknown>, label = 'Save') => withIntl(createElement(Button, props, label));

describe('Button loading', () => {
  it('is busy and disabled, and turns its passing light on', () => {
    // Arrange / Act
    const html = render({ loading: true, loadingLabel: 'Saving…' });
    // Assert
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('disabled=""');
    expect(html).toContain('data-loading="true"');
    expect(html).toMatch(/data-slot="button-shine"[^>]*data-on="true"/);
  });

  it('busy shows what is happening in words, never a spinner or loader icon', () => {
    // Arrange / Act
    const html = render({ loading: true, loadingLabel: 'Saving…' });
    const busy = html.slice(html.indexOf('data-slot="button-busy"'));
    // Assert
    expect(busy).toContain('Saving…');
    expect(busy).toContain('data-state="in"');
    expect(html).not.toContain('data-brand-loader');
    expect(html).not.toContain('animate-spin');
    expect(html).not.toContain('<svg');
  });

  it('falls back to a plain "Working…" when no words are given', () => {
    // Arrange / Act
    const html = render({ loading: true });
    // Assert
    expect(html.slice(html.indexOf('data-slot="button-busy"'))).toContain('Working…');
  });

  it('idle: the light is off', () => {
    // Arrange / Act
    const html = render({ loading: false, loadingLabel: 'Saving…' });
    // Assert
    expect(html).toContain('data-slot="button-shine"');
    expect(html).not.toMatch(/data-slot="button-shine"[^>]*data-on/);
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

  it('keeps the icons with the label; the busy words stand alone', () => {
    // Arrange
    const lead = createElement('svg', { 'data-testid': 'lead' });
    const trail = createElement('svg', { 'data-testid': 'trail' });
    // Act
    const html = withIntl(createElement(Button, { loading: true, loadingLabel: 'Going…' }, lead, 'Go', trail));
    const busy = html.slice(html.indexOf('data-slot="button-busy"'));
    const idle = html.slice(html.indexOf('data-slot="button-idle"'), html.indexOf('data-slot="button-busy"'));
    // Assert
    expect(idle).toContain('data-testid="lead"');
    expect(idle).toContain('data-testid="trail"');
    expect(busy).not.toContain('<svg');
    expect(busy).toContain('Going…');
  });

  it('an icon-only button keeps its icon and gets the light alone (no room for words)', () => {
    // Arrange / Act
    const html = withIntl(
      createElement(
        Button,
        { loading: true, loadingLabel: 'Refreshing…', 'aria-label': 'Refresh' },
        createElement('svg'),
      ),
    );
    // Assert
    expect(html).toMatch(/data-slot="button-shine"[^>]*data-on="true"/);
    expect(html).toContain('<svg');
    expect(html).not.toContain('Refreshing…');
    expect(html).not.toContain('button-busy');
  });

  it('is a plain button when the prop is left out (no stacked layers)', () => {
    // Arrange / Act
    const html = render({});
    // Assert
    expect(html).not.toContain('button-busy');
    expect(html).not.toContain('button-shine');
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
    const html = withIntl(el);
    // Assert
    expect(html.startsWith('<a')).toBe(true);
    expect(html).not.toContain('button-shine');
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
