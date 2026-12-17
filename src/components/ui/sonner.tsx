'use client';

import { CircleCheckIcon, InfoIcon, Loader2Icon, OctagonXIcon, TriangleAlertIcon } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

const DESKTOP = '(min-width: 768px)';

/** True from the `md` breakpoint up (where the phone tab bar is gone). Server and first paint: phone. */
function useIsDesktop(): boolean {
  return useSyncExternalStore(
    cb => {
      const mq = window.matchMedia(DESKTOP);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

/** Where toasts go. Phones: bottom, 8px above the tab bar, in thumb reach (Instagram). Desktop: top-centre, just under the 64px header so the nav stays visible (Klaviyo). */
export const TOAST_PLACEMENT = {
  desktop: { position: 'top-center', offset: 76 },
  phone: {
    position: 'bottom-center',
    offset: { bottom: 'calc(var(--tabbar-h) + 8px)', left: 16, right: 16 },
  },
} as const;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme();
  const desktop = useIsDesktop();
  const place = desktop ? TOAST_PLACEMENT.desktop : TOAST_PLACEMENT.phone;

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className="toaster group"
      position={place.position}
      offset={place.offset}
      mobileOffset={TOAST_PLACEMENT.phone.offset}
      icons={{
        success: <CircleCheckIcon className="text-success size-5" />,
        info: <InfoIcon className="text-info-soft-foreground size-5" />,
        warning: <TriangleAlertIcon className="text-warning-soft-foreground size-5" />,
        error: <OctagonXIcon className="text-destructive size-5" />,
        loading: <Loader2Icon className="size-5 animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          // brand sticker: cream card, 2px ink edge, hard shadow; the icon carries the tone, not a coloured fill
          toast:
            'min-h-11! rounded-[0.875rem]! border-2! border-ink! shadow-pop-sm! pr-12! text-[15px]! font-semibold!',
          // trailing 32px close, with a 44px hit area
          closeButton:
            "left-auto! right-2! top-1/2! size-8! -translate-y-1/2! translate-x-0! transform-none! rounded-full! border-0! bg-transparent! text-foreground/70! hover:bg-secondary! hover:text-foreground! after:absolute after:-inset-1.5 after:content-['']",
        },
      }}
      style={
        {
          '--normal-bg': 'var(--card)',
          '--normal-text': 'var(--card-foreground)',
          '--normal-border': 'var(--ink)',
          '--border-radius': '0.875rem',
          '--width': 'min(24rem, calc(100vw - 2rem))',
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

export { Toaster };
