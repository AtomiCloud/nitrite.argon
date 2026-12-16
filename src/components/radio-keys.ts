import type { KeyboardEvent } from 'react';

/**
 * Arrow-key navigation for a `role="radiogroup"` of `role="radio"` buttons (WAI-ARIA radio group pattern): the
 * arrows move to the next/previous radio, wrap around, and select it. Put it on the group, and give only the
 * checked radio `tabIndex={0}` (the rest -1) so Tab enters and leaves the group as one stop.
 */
export function radioGroupKeyDown(e: KeyboardEvent<HTMLElement>): void {
  const next =
    e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (next === 0) return;
  const radios = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])'));
  if (radios.length < 2) return;
  const at = radios.indexOf(document.activeElement as HTMLElement);
  const target = radios[(at + next + radios.length) % radios.length];
  e.preventDefault();
  target.focus();
  target.click();
}
