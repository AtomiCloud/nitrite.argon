'use client';

import { Check, Copy } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { Button } from '@/components/ui/button';
import { copyText } from '@/lib/clipboard';
import { cn } from '@/lib/utils';

/** How long the "Copied" confirmation stays. */
export const COPIED_MS = 1800;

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
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    if (!(await copyText(value))) return;
    setCopied(true);
    onCopied?.();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }

  return (
    <span className="relative inline-flex">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        data-slot="copy-button"
        data-copied={copied ? 'true' : undefined}
        aria-label={label ?? t('copy')}
        className={cn(copied && 'text-success', className)}
        onClick={copy}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
      <span
        role="status"
        className={cn(
          'bg-ink text-background pointer-events-none absolute -top-8 right-0 rounded-md px-2 py-1 text-xs font-bold whitespace-nowrap',
          !copied && 'sr-only',
        )}
      >
        {copied ? t('copied') : ''}
      </span>
    </span>
  );
}
