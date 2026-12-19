import localFont from 'next/font/local';

/**
 * Geist Mono, as `geist/font/mono` sets it up, minus the preload: it only shows in ids, trace codes and a few admin
 * cells, so it should not cost every first visit 70 KB ahead of the page's own content. Text that uses it fetches
 * it on demand and shows the system monospace font until it arrives (display: swap).
 */
export const geistMono = localFont({
  src: '../../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2',
  variable: '--font-geist-mono',
  weight: '100 900',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  fallback: [
    'ui-monospace',
    'SFMono-Regular',
    'Roboto Mono',
    'Menlo',
    'Monaco',
    'Liberation Mono',
    'DejaVu Sans Mono',
    'Courier New',
    'monospace',
  ],
});

/*
 * The two brand faces, self-hosted from @fontsource-variable (latin subset: English and Malay; Chinese uses the
 * device's Han font, see globals.css), 61 KB together.
 * Preloaded: found only through the CSS, they arrived ~1.2 s after first paint on Slow 4G, and the swap then moved
 * the page (CLS 0.13 on landing and FAQ on the CI runner). Fetched with the CSS, they are in before text is drawn.
 * Bricolage is display: optional (see below). When Figtree is still late, fallback-fonts.css gives the fallback the
 * same metrics where the device has Arial or a clone of it (next/font's own fallback face tries Arial only, which
 * Android and Linux lack).
 */
export const figtree = localFont({
  src: '../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
  variable: '--font-figtree',
  weight: '300 900',
  display: 'swap',
  preload: true,
  adjustFontFallback: false,
  fallback: ['Figtree Fallback'],
});

export const bricolage = localFont({
  src: '../../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  variable: '--font-bricolage',
  weight: '200 800',
  // optional, not swap: the headings are large, so a late swap reflows the hero (CLS 0.13 on the CI runner, landing
  // desktop, with the font in 0.01 s after first paint). Preloaded + optional, Chrome holds the first frame briefly
  // for it and never swaps afterwards; on a very slow first visit headings stay in the fallback for that page.
  display: 'optional',
  preload: true,
  adjustFontFallback: false,
  fallback: ['Bricolage Fallback'],
});
