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
