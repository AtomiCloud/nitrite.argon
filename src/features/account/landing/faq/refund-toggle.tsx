'use client';

import { Check, X } from 'lucide-react';
import { useState } from 'react';
import './faq.css';
import { cn } from '@/lib/utils';
import { cancelOutcome, ticketStates, type TicketState } from './refund-model';

export type RefundToggleLabels = {
  group: string;
  unsecured: string;
  secured: string;
  refundRow: string;
  refundFull: string;
  refundNone: string;
  resultUnsecured: string;
  resultSecured: string;
};

/**
 * "Cancel now: what happens?" Two real buttons (aria-pressed) pick whether our system has secured
 * the ticket; ONE result card redraws with the refund. The outcome comes from cancelOutcome()
 * (refund-model.ts), the same model the comparison table uses. The pressed button also carries a
 * check mark, so the choice is not told by colour alone.
 */
export function RefundToggle({ labels }: { labels: RefundToggleLabels }) {
  const [state, setState] = useState<TicketState>('unsecured');
  const full = cancelOutcome(state).refund === 'full';
  const result = state === 'unsecured' ? labels.resultUnsecured : labels.resultSecured;
  return (
    <div className="bg-card text-card-foreground border-ink shadow-pop-sm flex flex-col gap-4 rounded-2xl border-2 p-4">
      <div role="group" aria-label={labels.group} className="flex flex-col gap-2">
        <p className="text-sm font-bold" aria-hidden="true">
          {labels.group}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {ticketStates.map(s => {
            const on = state === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={on}
                data-state={s}
                onClick={() => setState(s)}
                className={cn(
                  'border-ink focus-visible:outline-ink flex min-h-12 items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-[15px] leading-tight font-bold transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px motion-reduce:transition-none',
                  on
                    ? 'bg-block text-block-foreground shadow-pop-sm'
                    : 'bg-secondary text-secondary-foreground hover:bg-accent',
                )}
              >
                {on ? <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden="true" /> : null}
                {labels[s]}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        data-testid="refund-diagram"
        data-state={state}
        className={cn(
          'border-ink rounded-xl border-2 px-3.5 py-3',
          full ? 'bg-success-soft text-success-soft-foreground' : 'bg-danger-soft text-danger-soft-foreground',
        )}
      >
        <div key={state} className="faq-pop flex flex-col gap-1">
          <span className="text-sm font-semibold opacity-80">{labels.refundRow}</span>
          <span className="font-display flex items-center gap-2 text-lg leading-tight font-extrabold">
            {full ? (
              <Check className="size-5 shrink-0" aria-hidden="true" />
            ) : (
              <X className="size-5 shrink-0" aria-hidden="true" />
            )}
            {full ? labels.refundFull : labels.refundNone}
          </span>
          <p className="text-[15px] leading-snug font-semibold">{result}</p>
        </div>
      </div>
    </div>
  );
}
