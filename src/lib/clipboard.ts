/** The slice of `navigator` that `copyText` uses (so a test can pass a fake). */
export type ClipboardLike = { clipboard?: { writeText?: (text: string) => Promise<void> } };

/**
 * Copy text to the clipboard. Resolves true when it worked, false when the browser refused (no permission, an
 * insecure origin, an old WebView): the caller decides what to show. Falls back to a hidden textarea and
 * `execCommand('copy')` where the async Clipboard API is missing.
 */
export async function copyText(
  text: string,
  nav: ClipboardLike | undefined = typeof navigator === 'undefined' ? undefined : navigator,
  doc: Document | undefined = typeof document === 'undefined' ? undefined : document,
): Promise<boolean> {
  if (nav?.clipboard?.writeText) {
    try {
      await nav.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the textarea route (a permission prompt was dismissed, the page is not focused, ...)
    }
  }
  if (!doc?.body || typeof doc.execCommand !== 'function') return false;
  // select() moves focus into the textarea: remember where it was (the copy button) and put it back after
  const previous = doc.activeElement as { focus?: (options?: FocusOptions) => void } | null;
  const area = doc.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  doc.body.appendChild(area);
  try {
    area.select();
    return doc.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
    previous?.focus?.({ preventScroll: true });
  }
}
