// Network Information is optional (notably on Safari). Keep listening so a
// switch to a metered or slow connection also stops a running painting.
type Connection = EventTarget & { saveData?: boolean; effectiveType?: string };

export function watchArtMotion(update: (allowed: boolean) => void) {
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  let idle = false;
  let cancelIdle: (() => void) | undefined;
  const sync = () => {
    const slow = ['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '');
    update(idle && !media.matches && !connection?.saveData && !slow);
  };
  const ready = () => {
    idle = true;
    sync();
  };
  const loaded = () => {
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(ready);
      cancelIdle = () => window.cancelIdleCallback(id);
    } else {
      // Give browsers without idle callbacks a turn after the load event.
      const id = setTimeout(ready, 500);
      cancelIdle = () => clearTimeout(id);
    }
  };
  if (document.readyState === 'complete') loaded();
  else window.addEventListener('load', loaded, { once: true });
  media.addEventListener('change', sync);
  connection?.addEventListener?.('change', sync);
  return () => {
    window.removeEventListener('load', loaded);
    cancelIdle?.();
    media.removeEventListener('change', sync);
    connection?.removeEventListener?.('change', sync);
  };
}
