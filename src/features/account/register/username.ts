// zod/mini: the register form validates in the browser; the mini build tree-shakes to the checks used here
import { z } from 'zod/mini';

/**
 * Username rules, ported 1:1 from argon's /register `errors()`:
 * 1-256 chars, lowercase letters / digits / dashes, starts with a letter,
 * no trailing or doubled dashes. zinc stays the authority: it enforces the
 * same rules, so this schema only gives fast feedback and never replaces it.
 */
export type UsernameError = 'minLength' | 'maxLength' | 'charset' | 'startEnd';

export const USERNAME_MAX = 256;

/** Validation codes are the issue messages; the UI maps them to localized copy. */
export const usernameSchema = z
  .string()
  .check(
    z.minLength(1, 'minLength' satisfies UsernameError),
    z.maxLength(USERNAME_MAX, 'maxLength' satisfies UsernameError),
    z.regex(/^[0-9a-z-]+$/, 'charset' satisfies UsernameError),
    z.regex(/^[a-z](-?[a-z0-9]+)*$/, 'startEnd' satisfies UsernameError),
  );

/** Every broken rule, in argon's order (the UI shows the first). */
export function usernameErrors(name: string): UsernameError[] {
  const parsed = usernameSchema.safeParse(name);
  if (parsed.success) return [];
  return parsed.error.issues.map(i => i.message as UsernameError);
}

/** i18n key (shared `auth` namespace) for each rule. */
export const USERNAME_ERROR_KEY = {
  minLength: 'errorMinLength',
  maxLength: 'errorMaxLength',
  charset: 'errorCharset',
  startEnd: 'errorStartEnd',
} as const satisfies Record<UsernameError, string>;
