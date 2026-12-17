'use client';

import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { copyText } from '@/lib/clipboard';
import { cn } from '@/lib/utils';

/** How long the "Copied" confirmation stays. */
export const COPIED_MS = 1800;
/** A refusal stays longer: the person has to read it and copy by hand. */
export const FAILED_MS = 5000;

/**
 * A 44px (phone) copy button for ids people paste elsewhere: ticket number, booking number, user ID.
 * It confirms with a check icon, a "Copied" tag and a polite live region, then resets (Klook e-ticket / Mercury refs).
 * `label` is the accessible name ("Copy ticket number"); it defaults to "Copy".
 */
export function CopyButton({
  value,
  label,
  className,
  onCopied,
}: {
  value: string;
  label?: string;
  className?: string;
  /** after a successful copy (analytics, tests) */
  onCopied?: () => void;
}) {
  const t = useTranslations('ui');
  const [state, setState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    const ok = await copyText(value);
    setState(ok ? 'copied' : 'failed');
    if (ok) onCopied?.();
    // both outcomes reset on their own timer (a second tap restarts it)
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), ok ? COPIED_MS : FAILED_MS);
  }

  const copied = state === 'copied';
  const failed = state === 'failed';
  return (
    <span className="relative inline-flex">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        data-slot="copy-button"
        data-copied={copied ? 'true' : undefined}
        data-failed={failed ? 'true' : undefined}
        aria-label={label ?? t('copy')}
        className={cn(copied && 'text-success', failed && 'text-destructive', className)}
        onClick={copy}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
      <span
        role="status"
        className={cn(
          'pointer-events-none absolute top-full right-0 z-10 mt-1 w-max max-w-56 rounded-md px-2 py-1 text-xs leading-snug font-bold',
          failed ? 'bg-destructive text-white' : 'bg-ink text-background whitespace-nowrap',
          state === 'idle' && 'sr-only',
        )}
      >
        {copied ? t('copied') : failed ? t('copyFailed') : ''}
      </span>
    </span>
  );
}
