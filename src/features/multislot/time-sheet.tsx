'use client';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useFormat } from '@/hooks/use-format';
import type { Failure } from '@/lib/api/problem';
import { cn } from '@/lib/utils';
import { fromZincDateString } from '@/features/purchase/schema';
import type { Direction } from '@/features/schedules/query';
import { loadSlotChips, slotChipsApi, type SlotChips, type SlotChipsPort } from './chips-api';
import { clockKey, type TimeChip } from './times';

export interface TimeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** the trip: zinc's dd-MM-yyyy date, the direction and the time already chosen */
  trip: { date: string; direction: Direction; time: string };
  /** the trip's own price, when the page has it (the checkout does) */
  ownPrice?: number | null;
  /** the extra times picked so far */
  selected: string[];
  /** the most times one trip may list, its own included (zinc `maxSlotsPerLine`) */
  max: number;
  onApply: (extras: string[]) => void;
  /** the control that opened the sheet: focus goes back to it when the sheet closes (Done, Escape, outside tap) */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  /** injectable for tests; defaults to the browser adapter */
  port?: SlotChipsPort;
}

/**
 * "Other times that work for you": time chips for the same day and direction. A bottom sheet on a phone, a dialog on
 * a desktop (the Dialog primitive is both). Up to `max - 1` extra times; a time that costs differently is disabled
 * with "Different price" (every accepted time costs the same, v1); past-cutoff and not-running times are not here.
 * The picks apply when the customer taps Done, so closing the sheet never changes the trip.
 */
export function TimeSheet(props: TimeSheetProps) {
  const { open, onOpenChange } = props;
  const t = useTranslations('purchaseFlow.multiSlot');
  const f = useFormat();
  const date = fromZincDateString(props.trip.date);
  const left = props.max - 1;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-md"
        data-testid="time-sheet"
        onCloseAutoFocus={e => {
          // the opener is not a Radix trigger, so hand focus back explicitly
          if (props.returnFocusRef?.current != null) {
            e.preventDefault();
            props.returnFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>
            {t('sheetBody', { count: left, date: date ? f.calendarDate(date, { dateStyle: 'medium' }) : '' })}
          </DialogDescription>
        </DialogHeader>
        {open ? <SheetBody {...props} /> : null}
      </DialogContent>
    </Dialog>
  );
}

/** Mounted only while the sheet is open, so every opening reads the times afresh and starts from what is picked. */
function SheetBody({ trip, ownPrice, selected, max, onApply, onOpenChange, port }: TimeSheetProps) {
  const t = useTranslations('purchaseFlow.multiSlot');
  const tb = useTranslations('busy');
  const f = useFormat();
  const left = max - 1;
  const [draft, setDraft] = useState<string[]>(selected);
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'ok'; data: SlotChips } | { status: 'error'; problem: Failure }
  >({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const failure = t('loadError');
  const adapter = useMemo(() => port ?? slotChipsApi(undefined, failure), [port, failure]);

  useEffect(() => {
    let live = true;
    // a new read after "Try again"
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({ status: 'loading' });
    void loadSlotChips(adapter, { ...trip, ownPrice }, new Date()).then(r => {
      if (live) setState(r.ok ? { status: 'ok', data: r.data } : { status: 'error', problem: r.problem });
    });
    return () => {
      live = false;
    };
    // the trip's identity, not the object
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter, trip.date, trip.direction, trip.time, ownPrice, attempt]);

  // only a time that is still bookable at the same price counts; a stale pick is shown (to take it off) but not kept
  const okNow = new Set(
    state.status === 'ok' ? state.data.chips.filter(c => c.state === 'ok').map(c => clockKey(c.time)) : [],
  );
  const shown = new Set(state.status === 'ok' ? state.data.chips.map(c => clockKey(c.time)) : []);
  const applicable = state.status === 'ok' ? draft.filter(x => okNow.has(clockKey(x))) : draft;
  // a pick whose price has moved: it must be taken off (it is still on screen to do so) before Done applies anything
  const stale = draft.some(x => shown.has(clockKey(x)) && !okNow.has(clockKey(x)));
  const chosen = new Set(draft.map(clockKey));
  const full = draft.length >= left;

  function toggle(chip: TimeChip) {
    setDraft(d => {
      if (d.some(x => clockKey(x) === clockKey(chip.time))) return d.filter(x => clockKey(x) !== clockKey(chip.time));
      return d.length >= left ? d : [...d, chip.time];
    });
  }

  return (
    <>
      {state.status === 'loading' ? (
        <p className="text-muted-foreground text-sm" role="status" data-testid="time-sheet-loading">
          {tb('loading')}
        </p>
      ) : null}
      {state.status === 'error' ? (
        <div role="alert" className="flex flex-col gap-2 text-sm" data-testid="time-sheet-error">
          <p className="text-destructive font-medium">{state.problem.message}</p>
          <Button size="sm" variant="outline" className="w-fit" onClick={() => setAttempt(n => n + 1)}>
            {t('retry')}
          </Button>
        </div>
      ) : null}
      {state.status === 'ok' && state.data.chips.length === 0 ? (
        <p className="bg-muted rounded-xl p-4 text-sm" data-testid="time-sheet-empty">
          {t('empty')}
        </p>
      ) : null}
      {state.status === 'ok' && state.data.chips.length > 0 ? (
        <>
          {stale ? (
            <p role="alert" className="text-destructive text-sm font-semibold" data-testid="time-sheet-stale">
              {t('staleBlock')}
            </p>
          ) : null}
          <p className="text-muted-foreground text-sm" aria-live="polite" data-testid="time-sheet-count">
            {full ? t('limitReached', { max }) : t('pickMore', { count: left - draft.length })}
          </p>
          <ul className="grid grid-cols-2 gap-2" aria-label={t('title')} data-testid="time-chips">
            {state.data.chips.map(chip => {
              const on = chosen.has(clockKey(chip.time));
              const blocked = chip.state !== 'ok';
              // a picked time can always be taken off again, even when its price has since moved
              const disabled = on ? false : blocked || full;
              return (
                <li key={chip.time}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={disabled}
                    onClick={() => toggle(chip)}
                    data-testid="time-chip"
                    data-time={chip.time}
                    data-state={on ? 'picked' : chip.state}
                    className={cn(
                      'focus-visible:outline-ink flex min-h-14 w-full items-center gap-2 rounded-2xl border-2 px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
                      on ? 'border-ink bg-sun text-sun-foreground shadow-pop-sm' : 'bg-card hover:bg-secondary',
                      disabled && !on && 'bg-muted text-muted-foreground hover:bg-muted cursor-not-allowed',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'border-ink flex size-5 shrink-0 items-center justify-center rounded-md border-2 bg-white',
                        disabled && !on && 'border-border',
                      )}
                    >
                      {on ? <Check className="text-ink size-3.5" strokeWidth={3} /> : null}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="font-display tabular text-lg leading-tight font-extrabold">
                        {f.clock(chip.time, { hourCycle: 'h12' })}
                      </span>
                      <span className="text-xs">
                        {chip.state === 'different' ? (
                          <>
                            <span className="font-semibold">{t('differentPrice')}</span>
                            {chip.price != null ? <span className="tabular"> · {f.money(chip.price)}</span> : null}
                          </>
                        ) : chip.state === 'unknown' ? (
                          t('priceUnknown')
                        ) : chip.price != null ? (
                          <span className="tabular">{f.money(chip.price)}</span>
                        ) : null}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      <DialogFooter className="gap-2 sm:flex-col">
        <Button
          size="lg"
          variant="catch"
          className="w-full"
          onClick={() => {
            // only times that are still bookable at the same price are kept
            onApply(applicable);
            onOpenChange(false);
          }}
          disabled={stale}
          data-testid="time-sheet-done"
        >
          {t('done')}
        </Button>
        {draft.length > 0 ? (
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => setDraft([])}
            data-testid="time-sheet-clear"
          >
            {t('clear')}
          </Button>
        ) : null}
      </DialogFooter>
    </>
  );
}
