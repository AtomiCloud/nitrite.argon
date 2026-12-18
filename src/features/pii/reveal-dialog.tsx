'use client';
import { ShieldAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FieldError, fieldErrorProps } from '@/components/ui/field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { piiApi } from './api';
import { NOTE_MAX, REASON_CODES, revealFailureKind, validateReveal, type RevealField } from './logic';
import { useReveals } from './reveal-provider';
import { STICKY_FOOTER } from '@/features/trips/trip-bits';

/**
 * "Reveal details": staff type the customer's username EXACTLY as the customer gave it in their support request
 * (sent as typed: zinc compares it with no trimming or case folding) and pick why. zinc audits the attempt; only
 * on a match does this ONE user's data come back. The dialog never shows, prefills or hints at the real username.
 * Nothing typed here is stored anywhere.
 */
export function RevealDialog({
  userId,
  open,
  onOpenChange,
}: {
  userId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations('adminOps.pii');
  const te = useTranslations('adminOps.pii.errors');
  const reveals = useReveals();
  const ids = useId();
  const [username, setUsername] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState<Partial<Record<RevealField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ kind: 'mismatch' | 'rateLimited' | 'other'; trace?: string | null } | null>(
    null,
  );
  const summary = useRef<HTMLDivElement>(null);
  // bumped when a submit fails: the error summary has rendered by the time this effect runs, so it can take focus
  const [focusTick, setFocusTick] = useState(0);
  useEffect(() => {
    if (focusTick > 0) summary.current?.focus();
  }, [focusTick]);

  const errors = validateReveal({ username, reason, note });
  // An untouched or empty field is only flagged by a submit: a blur must never grow the form under a pointer that is
  // about to press "Reveal" (the click would land on the moved layout). Typed-but-wrong text is flagged live.
  const filled: Record<RevealField, boolean> = { username: username !== '', reason: reason !== '', note: note !== '' };
  const shown = (f: RevealField) => (submitted || (touched[f] && filled[f]) ? errors[f] : undefined);
  const mismatch = failure?.kind === 'mismatch';

  function reset() {
    setUsername('');
    setReason('');
    setNote('');
    setTouched({});
    setSubmitted(false);
    setFailure(null);
  }

  function change(next: boolean) {
    if (busy) return;
    if (!next) reset();
    onOpenChange(next);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setSubmitted(true);
    setFailure(null);
    if (Object.keys(errors).length > 0) {
      // the error summary takes focus and links to every field that needs fixing
      setFocusTick(n => n + 1);
      return;
    }
    setBusy(true);
    const r = await piiApi().reveal(userId, { username, reason, ...(note !== '' ? { note } : {}) }, te('other'));
    setBusy(false);
    if (!r.ok) {
      setFailure({ kind: revealFailureKind(r.problem), trace: r.problem.traceId });
      setFocusTick(n => n + 1);
      return;
    }
    reveals.put(r.data);
    reset();
    onOpenChange(false);
    toast.info(t('toast', { minutes: Math.max(1, Math.round(r.data.ttlMs / 60_000)) }));
  }

  const summaryItems: { field: RevealField | null; text: string }[] =
    !submitted && !failure
      ? []
      : [
          ...(shown('username') ? [{ field: 'username' as const, text: te(shown('username')!) }] : []),
          ...(shown('reason') ? [{ field: 'reason' as const, text: te(shown('reason')!) }] : []),
          ...(shown('note') ? [{ field: 'note' as const, text: te(shown('note')!) }] : []),
          ...(failure ? [{ field: mismatch ? ('username' as const) : null, text: te(failure.kind) }] : []),
        ];

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldAlert className="text-primary size-5 shrink-0" aria-hidden="true" />
            {t('dialog.title')}
          </DialogTitle>
          <DialogDescription>{t('dialog.description')}</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} noValidate className="flex flex-col gap-4" data-testid="reveal-form">
          {/* error summary: focused on a failed submit, each item links to its field (aria-live via role=alert) */}
          {summaryItems.length > 0 ? (
            <div
              ref={summary}
              tabIndex={-1}
              role="alert"
              data-testid="reveal-errors"
              className="border-destructive/40 bg-destructive/5 text-destructive focus-visible:ring-destructive/20 rounded-xl border-2 p-3 text-sm outline-none focus-visible:ring-4"
            >
              <p className="font-semibold">{failure ? te(`${failure.kind}Title`) : te('summaryTitle')}</p>
              <ul className="mt-1 flex flex-col gap-1">
                {summaryItems.map(i => (
                  <li key={i.text}>
                    {i.field ? (
                      <a className="underline underline-offset-2" href={`#${ids}-${i.field}`}>
                        {i.text}
                      </a>
                    ) : (
                      i.text
                    )}
                  </li>
                ))}
              </ul>
              {failure?.kind === 'other' && failure.trace && failure.trace !== 'local' ? (
                <p className="text-muted-foreground mt-1 font-mono text-xs">trace {failure.trace}</p>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${ids}-username`}>{t('dialog.usernameLabel')}</Label>
            <Input
              id={`${ids}-username`}
              name="username"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              enterKeyHint="next"
              value={username}
              onChange={e => {
                setUsername(e.target.value);
                setFailure(null);
              }}
              onBlur={() => setTouched(s => ({ ...s, username: true }))}
              className="h-11"
              {...fieldErrorProps(`${ids}-username-err`, shown('username') ?? (mismatch ? te('mismatch') : undefined))}
              aria-describedby={`${ids}-username-help${shown('username') || mismatch ? ` ${ids}-username-err` : ''}`}
            />
            <p id={`${ids}-username-help`} className="text-muted-foreground text-xs">
              {t('dialog.usernameHelp')}
            </p>
            <div className="min-h-5">
              <FieldError id={`${ids}-username-err`}>
                {shown('username') ? te(shown('username')!) : mismatch ? te('mismatch') : undefined}
              </FieldError>
            </div>
          </div>

          {/* why: tap-only choices (the keyboard is for free text), one fixed list from zinc */}
          <fieldset id={`${ids}-reason`} className="flex flex-col gap-2" aria-describedby={`${ids}-reason-err`}>
            <legend className="mb-1 text-sm leading-none font-medium">{t('dialog.reasonLabel')}</legend>
            <div role="radiogroup" aria-label={t('dialog.reasonLabel')} className="grid gap-2 sm:grid-cols-2">
              {REASON_CODES.map(code => (
                <label
                  key={code}
                  className={cn(
                    'border-input bg-card has-[:focus-visible]:outline-ink flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-3 py-2 text-sm font-medium transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2',
                    reason === code && 'border-primary bg-primary-soft text-primary-soft-foreground',
                  )}
                >
                  <input
                    type="radio"
                    name={`${ids}-reason`}
                    value={code}
                    checked={reason === code}
                    onChange={() => setReason(code)}
                    className="accent-primary size-4 shrink-0"
                    data-testid={`reason-${code}`}
                  />
                  {t(`reasons.${code}`)}
                </label>
              ))}
            </div>
            <div className="min-h-5">
              <FieldError id={`${ids}-reason-err`}>{shown('reason') ? te(shown('reason')!) : undefined}</FieldError>
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${ids}-note`}>{t('dialog.noteLabel')}</Label>
            <textarea
              id={`${ids}-note`}
              name="note"
              rows={2}
              enterKeyHint="done"
              value={note}
              onChange={e => setNote(e.target.value)}
              onBlur={() => setTouched(s => ({ ...s, note: true }))}
              className={cn(
                'border-input bg-card shadow-field min-h-16 w-full rounded-xl border-2 px-3.5 py-2.5 text-base outline-none md:text-sm',
                'focus-visible:border-primary focus-visible:ring-primary/15 focus-visible:ring-4',
                'aria-invalid:border-destructive aria-invalid:ring-destructive/20',
              )}
              {...fieldErrorProps(`${ids}-note-err`, shown('note'))}
              aria-describedby={`${ids}-note-help${shown('note') ? ` ${ids}-note-err` : ''}`}
            />
            <p id={`${ids}-note-help`} className="text-muted-foreground flex justify-between gap-2 text-xs">
              <span>{t('dialog.noteHelp', { max: NOTE_MAX })}</span>
              <span className="tabular shrink-0">{`${note.length}/${NOTE_MAX}`}</span>
            </p>
            <div className="min-h-5">
              <FieldError id={`${ids}-note-err`}>{shown('note') ? te(shown('note')!) : undefined}</FieldError>
            </div>
          </div>

          <DialogFooter className={cn(STICKY_FOOTER, 'gap-2')}>
            <Button type="button" variant="outline" className="h-11" onClick={() => change(false)} disabled={busy}>
              {t('dialog.cancel')}
            </Button>
            <Button
              type="submit"
              className="h-11"
              loading={busy}
              loadingLabel={t('dialog.submitting')}
              data-testid="reveal-submit"
            >
              {t('dialog.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
