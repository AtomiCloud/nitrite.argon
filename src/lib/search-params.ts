/** Next 16 page `searchParams` prop. */
export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** First value of a search param, or null. */
export function one(v: string | string[] | undefined): string | null {
  return (Array.isArray(v) ? v[0] : v) ?? null;
}
