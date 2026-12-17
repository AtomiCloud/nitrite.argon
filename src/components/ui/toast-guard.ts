/**
 * A modal (dialog / sheet) treats a press on anything outside itself as "dismiss". The toaster lives outside, so
 * tapping a toast (or its close) behind an open sheet would close the sheet. Pass this to the modal's
 * `onPointerDownOutside` / `onInteractOutside`: it cancels the dismiss when the press landed on a toast.
 */
export function ignoreToastPress(e: { detail: { originalEvent: Event }; preventDefault(): void }): void {
  const target = e.detail.originalEvent.target;
  if (target instanceof Element && target.closest('[data-sonner-toaster]')) e.preventDefault();
}
