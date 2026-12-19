export const DEFAULT_TTL_SECONDS: number;
export const PHONE_MESSAGE: string;
export const NAME_MESSAGE: string;
export function normalisePhone(raw: unknown): string | null;
export function normaliseLegalName(raw: unknown): string | null;
export function fakeQr(orderId: string, total: string, expiresAt: string): string;
export function makeRoutes(helpers: Record<string, unknown>): [string, RegExp, (...args: never[]) => unknown][];
