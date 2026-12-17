/**
 * Avatar letters: first + last initial of the name ("Mock Traveller" → "MT"), one letter for a single word,
 * the email's first letter when there is no name.
 */
export function initials(name: string | null, email: string | null): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return `${first(words[0])}${first(words[words.length - 1])}`.toUpperCase();
  const one = words[0] ?? (email ?? '').trim();
  return first(one).toUpperCase() || '?';
}

/** First user-perceived character (handles emoji / surrogate pairs). */
function first(s: string): string {
  return Array.from(s)[0] ?? '';
}
