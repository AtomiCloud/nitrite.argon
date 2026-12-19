import { NextIntlClientProvider } from 'next-intl';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { messagesFor, publicMessages } from '@/i18n/messages';
import en from '@/lib/i18n/locales/en.json';
import ms from '@/lib/i18n/locales/ms.json';
import zh from '@/lib/i18n/locales/zh.json';
import { DirectionPicker } from './direction-picker';

const CATALOGS = { en, ms, zh } as const;
type Locale = keyof typeof CATALOGS;
type Props = Omit<ComponentProps<typeof DirectionPicker>, 'onChange'>;

/** Renders inside the provider, as the app does. The provider's props are cast: its `children` arrives as the 3rd createElement argument. */
const render = (props: Props, locale: Locale = 'en') =>
  renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      { locale, messages: CATALOGS[locale] } as unknown as ComponentProps<typeof NextIntlClientProvider>,
      createElement(DirectionPicker, { ...props, onChange: () => undefined }),
    ),
  );

/** The markup of one radio: its role, which route it names, and whether it is chosen. */
const radios = (html: string) => [...html.matchAll(/<button[^>]*role="radio"[^>]*>[^<]*<\/button>/g)].map(([m]) => m);

describe('DirectionPicker', () => {
  it('is one radiogroup that both routes sit in, each named by its own words and described by the full route', () => {
    // Arrange: inputs are inline
    // Act
    const html = render({ value: 'WToJ', label: 'Travel direction' });
    // Assert
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('aria-label="Travel direction"');
    const [toJb, toWoodlands] = radios(html);
    // a route's name is the text on it: what a voice-control user says is what is on screen (WCAG 2.5.3), so
    // neither route carries an aria-label over its words
    expect(toJb).toContain('>Woodlands to JB<');
    expect(toJb).not.toMatch(/\saria-label="/);
    expect(toJb).toContain('aria-description="Woodlands to JB Sentral"');
    expect(toWoodlands).toContain('>JB to Woodlands<');
    expect(toWoodlands).not.toMatch(/\saria-label="/);
    expect(toWoodlands).toContain('aria-description="JB Sentral to Woodlands"');
    // no swap button and no From/To pair to decode
    expect(html).not.toContain('Swap');
    expect(html).not.toContain('>From<');
  });

  it('has the chosen route checked and the other unchecked, in both directions', () => {
    // Arrange: inputs are inline
    // Act
    const towardsJb = radios(render({ value: 'WToJ', label: 'x' }));
    const towardsWoodlands = radios(render({ value: 'JToW', label: 'x' }));
    // Assert
    expect(towardsJb[0]).toContain('aria-checked="true"');
    expect(towardsJb[1]).toContain('aria-checked="false"');
    expect(towardsWoodlands[0]).toContain('aria-checked="false"');
    expect(towardsWoodlands[1]).toContain('aria-checked="true"');
  });

  it('is named by the visible label when there is one', () => {
    // Arrange: inputs are inline
    // Act
    const group = render({ value: 'JToW', labelId: 'direction-label' }).match(/<div[^>]*role="radiogroup"[^>]*>/)![0];
    // Assert
    expect(group).toContain('aria-labelledby="direction-label"');
    expect(group).not.toMatch(/\saria-label="/); // one name only: the visible label
  });

  it.each([
    ['ms', 'Woodlands ke JB', 'Woodlands ke JB Sentral', 'JB ke Woodlands', 'JB Sentral ke Woodlands'],
    ['zh', '兀兰前往新山', '兀兰前往新山中央车站', '新山前往兀兰', '新山中央车站前往兀兰'],
  ] as const)(
    'says both routes in %s on screen, in their names and in their descriptions',
    (locale, toJb, toJbFull, toWoodlands, toWoodlandsFull) => {
      // Arrange: inputs are inline
      // Act
      const html = render({ value: 'WToJ', label: messagesFor(locale).flow.direction }, locale);
      const [first, second] = radios(html);
      // Assert
      expect(html).toContain(`aria-label="${messagesFor(locale).flow.direction}"`);
      expect(first).toContain(`aria-description="${toJbFull}"`);
      expect(first).toContain(`>${toJb}<`);
      expect(second).toContain(`aria-description="${toWoodlandsFull}"`);
      expect(second).toContain(`>${toWoodlands}<`);
      for (const english of ['Woodlands to JB', 'JB to Woodlands']) expect(html).not.toContain(`>${english}<`);
    },
  );

  it('names the group in its own language (the three names differ)', () => {
    // Arrange
    const names = [en.flow.direction, ms.flow.direction, zh.flow.direction];
    // Act
    const unique = new Set(names);
    // Assert
    expect(unique.size).toBe(3);
    expect(names.every(name => name.length > 2)).toBe(true);
  });

  it('gives signed-out visitors the route labels (the landing hero is public)', () => {
    // Arrange
    const locales = ['en', 'ms', 'zh'] as const;
    // Act
    const payloads = locales.map(locale => publicMessages(messagesFor(locale)));
    // Assert: BunnyBooker's four route keys from `schedules`, nothing else of that page, and the group's name
    for (const payload of payloads) {
      expect(Object.keys(payload.schedules).sort()).toEqual([
        'jbSentralToWoodlands',
        'jbToWoodlands',
        'woodlandsToJb',
        'woodlandsToJbSentral',
      ]);
      expect(Object.keys(payload.flow)).toContain('direction');
      expect(Object.keys(payload.flow)).not.toContain('swap');
    }
  });
});
