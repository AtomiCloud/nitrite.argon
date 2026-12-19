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
 * device's Han font, see globals.css). Through next/font so each gets a fallback face whose metrics are adjusted to
 * match it: text drawn before the web font arrives (font-display: swap) already takes the same room, so the swap
 * does not shift the page (it measured CLS 0.14 on landing/FAQ with a plain system fallback). Not preloaded: on a
 * slow network they would compete with the page's own HTML, CSS and LCP image.
 */
export const figtree = localFont({
  src: '../../node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
  variable: '--font-figtree',
  weight: '300 900',
  display: 'swap',
  preload: false,
  adjustFontFallback: 'Arial',
});

export const bricolage = localFont({
  src: '../../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  variable: '--font-bricolage',
  weight: '200 800',
  display: 'swap',
  preload: false,
  adjustFontFallback: 'Arial',
});
