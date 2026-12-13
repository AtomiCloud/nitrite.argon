/** Mock zinc port the Playwright run uses (set by playwright.config.ts; override with PW_ZINC_PORT). */
export const ZINC_PORT = Number(process.env.PW_ZINC_PORT ?? 9102);
export const ZINC_URL = `http://localhost:${ZINC_PORT}`;
