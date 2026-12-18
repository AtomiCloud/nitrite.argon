'use client';
import { Lock, LockOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

/**
 * A personal value (name, passport number, email) that staff may see masked. Masked: the value zinc sent plus a
 * lock and "Masked" for screen readers. Revealed: the unmasked value with an open lock. Not masked (the owner's
 * own data, or any customer view): the plain value, no decoration.
 */
export function PiiText({
  value,
  masked,
  revealed,
  className,
}: {
  /** what to show: zinc's value (masked for staff looking at another user), or the overlaid real one while revealed */
  value: string | null | undefined;
  masked: boolean;
  /** an active reveal is showing the real value */
  revealed?: boolean;
  className?: string;
}) {
  const t = useTranslations('adminOps.pii');
  if (!masked) return <span className={className}>{value}</span>;
  const shown = value;
  const open = !!revealed;
  return (
    <span className={cn('min-w-0', className)} data-pii={open ? 'revealed' : 'masked'}>
      <span className="break-words">{shown}</span>{' '}
      {open ? (
        <LockOpen className="text-muted-foreground inline size-3 align-[-1px]" aria-hidden="true" />
      ) : (
        <Lock className="text-muted-foreground inline size-3 align-[-1px]" aria-hidden="true" />
      )}
      <span className="sr-only">{open ? t('revealed') : t('masked')}</span>
    </span>
  );
}
