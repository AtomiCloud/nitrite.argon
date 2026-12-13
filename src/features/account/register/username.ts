/**
 * Username rules, ported 1:1 from argon's /register `errors()`:
 * 1-256 chars, lowercase letters / digits / dashes, starts with a letter,
 * no trailing or doubled dashes. zinc enforces the same rules.
 */
export type UsernameError = 'minLength' | 'maxLength' | 'charset' | 'startEnd';

export const USERNAME_MAX = 256;

/** Every broken rule, in argon's order (the UI shows the first). */
export function usernameErrors(name: string): UsernameError[] {
  const errors: UsernameError[] = [];
  if (name.length < 1) errors.push('minLength');
  if (name.length > USERNAME_MAX) errors.push('maxLength');
  if (!/^[0-9a-z-]+$/.test(name)) errors.push('charset');
  if (!/^[a-z](-?[a-z0-9]+)*$/.test(name)) errors.push('startEnd');
  return errors;
}

/** i18n key (shared `auth` namespace) for each rule. */
export const USERNAME_ERROR_KEY = {
  minLength: 'errorMinLength',
  maxLength: 'errorMaxLength',
  charset: 'errorCharset',
  startEnd: 'errorStartEnd',
} as const satisfies Record<UsernameError, string>;
