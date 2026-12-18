'use client';
import { ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Mascot } from '@/components/brand/mascot';

/** `opening`: Card/setup + the hand-over to Airwallex. `saving`: back from Airwallex while `Card/setup/{id}/complete` runs. */
export type CardLoadingKind = 'opening' | 'saving';

const noop = () => () => {};
const bodyNow = () => document.body;
const bodyOnServer = () => null;

/**
 * The whole screen turns into one loading state while a card is opened on / saved from Airwallex's hosted page:
 * the branded seal (its `loading` pose), what is happening, and who secures it. It covers the viewport, header and tab
 * bar included, and while it is up:
 *  - it is a modal dialog named by its visible title (the focus target), with a polite status region inside that is
 *    mounted empty and filled just after, so the text is announced; everything else on the page is `inert` (not
 *    focusable, not read) and only the background `<main>` is `aria-busy`; the page behind cannot scroll
 *  - focus moves to it, and goes back to where it was (or to <main>) when it goes away
 *  - nothing here spins: the seal keeps its still pose with `prefers-reduced-motion` and only opacity animates
 * Rendered in a portal on <body>, so no transformed ancestor can shrink its `fixed` box; the server render (and the
 * first client render) shows it in place, so the return page is covered from the first paint: render it OUTSIDE any
 * animated/transformed container (a transform makes `fixed` relative to that box, not the viewport).
 */
export function CardLoadingScreen({ kind }: { kind: CardLoadingKind }) {
  const t = useTranslations('cards.loading');
  const ref = useRef<HTMLDivElement>(null);
  const host = useSyncExternalStore(noop, bodyNow, bodyOnServer);
  const titleId = useId();
  const title = t(kind);
  // the status text lands after the region is mounted (assistive tech announces a change, not what was already there);
  // a new host (server render -> portal) or a new kind remounts / changes the region, so it is announced again
  const [said, setSaid] = useState<{ host: HTMLElement | null; kind: CardLoadingKind; text: string } | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setSaid({ host, kind, text: title }), 60);
    return () => clearTimeout(id);
  }, [host, kind, title]);
  const announced = said && said.host === host && said.kind === kind ? said.text : '';

  useEffect(() => {
    const el = ref.current;
    if (!el || !host) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const main = document.getElementById('main');
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    main?.setAttribute('aria-busy', 'true');
    const inerted = Array.from(document.body.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && c !== el && !c.inert,
    );
    for (const c of inerted) c.inert = true;
    el.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = overflow;
      main?.removeAttribute('aria-busy');
      for (const c of inerted) c.inert = false;
      // the button that started it may be gone (checkout hides it while busy): fall back to the page's main region
      const back = before?.isConnected && before !== document.body ? before : main;
      if (back) {
        if (!back.matches('a[href], button, input, select, textarea, [tabindex]')) back.tabIndex = -1;
        back.focus({ preventScroll: true });
      }
    };
  }, [host]);

  const screen = (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      data-testid="card-loading"
      data-kind={kind}
      className="bg-background text-foreground fixed inset-0 z-[100] flex flex-col items-center justify-center outline-none"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.5rem, env(safe-area-inset-right))',
      }}
    >
      <div className="card-loading-in flex max-w-sm flex-col items-center gap-6 text-center select-none">
        <Mascot mood="loading" priority className="w-44 md:w-56" sizes="224px" />
        <p id={titleId} className="font-display text-2xl font-extrabold text-balance" data-testid="card-loading-title">
          {title}
        </p>
        <p className="text-muted-foreground flex items-center gap-1.5 text-sm font-medium">
          <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
          {t('secured')}
        </p>
      </div>
      <p role="status" aria-live="polite" className="sr-only" data-testid="card-loading-status">
        {announced}
      </p>
    </div>
  );
  return host ? createPortal(screen, host) : screen;
}
