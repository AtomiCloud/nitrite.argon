/** Fire a Fathom event if the script is loaded; no-op otherwise. */
export function track(event: string): void {
  if (typeof window === 'undefined') return;
  (window as unknown as { fathom?: { trackEvent?: (e: string) => void } }).fathom?.trackEvent?.(event);
}
