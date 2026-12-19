'use client';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { RevealDialog } from './reveal-dialog';
import { useReveals } from './reveal-provider';

/**
 * "Reveal details" for ONE user (and "Hide details" once revealed). `who` names the person for screen readers,
 * from values that are already masked on screen (never the real name).
 */
export function RevealButton({
  userId,
  who,
  size = 'sm',
  variant = 'outline',
  iconOnly = false,
  label,
  className,
}: {
  userId: string;
  who?: string;
  size?: 'sm' | 'default';
  variant?: 'outline' | 'ghost' | 'secondary';
  /** dense rows: just the eye, the label stays for screen readers and as the tooltip */
  iconOnly?: boolean;
  /** replaces "Reveal details" (e.g. "Reveal to open ticket") */
  label?: string;
  className?: string;
}) {
  const t = useTranslations('adminOps.pii');
  const reveals = useReveals();
  const [open, setOpen] = useState(false);
  const active = reveals.get(userId) !== null;
  // focus goes back to this row's button when the dialog closes (on success it is the "Hide details" button)
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      {active ? (
        <Button
          type="button"
          size={iconOnly ? 'icon-sm' : size}
          variant={variant}
          className={className}
          ref={triggerRef}
          onClick={() => reveals.hide(userId)}
          aria-label={who ? t('hideFor', { who }) : iconOnly ? t('hide') : undefined}
          title={t('hide')}
          data-testid="hide-details"
        >
          <EyeOff aria-hidden="true" />
          {iconOnly ? null : t('hide')}
        </Button>
      ) : (
        <Button
          type="button"
          size={iconOnly ? 'icon-sm' : size}
          variant={variant}
          className={className}
          ref={triggerRef}
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
          aria-label={who ? t('revealFor', { who }) : iconOnly ? t('reveal') : undefined}
          title={t('reveal')}
          data-testid="reveal-details"
        >
          <Eye aria-hidden="true" />
          {iconOnly ? null : (label ?? t('reveal'))}
        </Button>
      )}
      <RevealDialog
        userId={userId}
        open={open}
        onOpenChange={setOpen}
        onCloseAutoFocus={e => {
          e.preventDefault();
          // after the re-render: on success the button has become "Hide details"
          setTimeout(() => triggerRef.current?.focus(), 0);
        }}
      />
    </>
  );
}
