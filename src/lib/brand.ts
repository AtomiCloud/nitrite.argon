/**
 * The ONE place the product name lives. Everything user-facing reads it from
 * here (catalog strings use the __BRAND__ token, see src/i18n/messages.ts).
 * There is no domain yet: the public URL is the APP_BASE_URL setting.
 */
export const brand = {
  name: 'SnatcherSeal',
  tagline: 'KTMB Shuttle Tebrau tickets, snatched for you',
  /**
   * Colour palette: 'seal' | 'harbour' | 'kelp' (src/app/palettes.css,
   * swatches in docs/DESIGN-REFS.md). 'seal' is built from the brand art and
   * is the TEMPORARY default until the owner signs off a colour.
   */
  palette: 'seal' as 'seal' | 'harbour' | 'kelp',
  /** Route stations, used by the route switcher and success pages. */
  stations: {
    woodlands: 'Woodlands CIQ',
    jb: 'JB Sentral',
  },
} as const;

export type Brand = typeof brand;
