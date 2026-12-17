'use client';

import { ArrowDown, ArrowRight, Check, Ticket, X } from 'lucide-react';
import { useState } from 'react';
import './faq.css';
import { cn } from '@/lib/utils';
import { cancelOutcome, ticketStates, type TicketState } from './refund-model';

export type RefundToggleLabels = {
  group: string;
  ticket: string;
  unsecured: string;
  secured: string;
  cancelRow: string;
  cancelYes: string;
  refundRow: string;
  refundFull: string;
  refundNone: string;
  resultUnsecured: string;
  resultSecured: string;
};

/**
 * "Cancel now: what happens?" Two real buttons (aria-pressed) pick whether our system has secured
 * the ticket; the diagram beside them redraws: your ticket -> cancel -> refund. The outcome comes
 * from cancelOutcome() (refund-model.ts), the same model the comparison table uses.
 */
export function RefundToggle({ labels }: { labels: RefundToggleLabels }) {
  const [state, setState] = useState<TicketState>('unsecured');
  const outcome = cancelOutcome(state);
  const full = outcome.refund === 'full';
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
                  'border-ink focus-visible:outline-ink min-h-12 rounded-xl border-2 px-3 text-[15px] font-bold transition-[transform,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-px motion-reduce:transition-none',
                  on
                    ? 'bg-block text-block-foreground shadow-pop-sm'
                    : 'bg-secondary text-secondary-foreground hover:bg-accent',
                )}
              >
                {labels[s]}
              </button>
            );
          })}
        </div>
      </div>

      <div
        data-testid="refund-diagram"
        data-state={state}
        className="flex flex-col items-stretch gap-2 md:flex-row md:items-stretch md:gap-3"
      >
        <Stage label={labels.ticket} tone="plain">
          <Ticket className="size-5 shrink-0" aria-hidden="true" />
          <span>{labels[state]}</span>
        </Stage>
        <Arrow />
        <Stage label={labels.cancelRow} tone="success">
          <Check className="size-5 shrink-0" aria-hidden="true" />
          <span>{labels.cancelYes}</span>
        </Stage>
        <Arrow />
        <Stage
          key={state}
          label={labels.refundRow}
          tone={full ? 'success' : 'danger'}
          className="faq-pop"
        >
          {full ? (
            <Check className="size-5 shrink-0" aria-hidden="true" />
          ) : (
            <X className="size-5 shrink-0" aria-hidden="true" />
          )}
          <span>{full ? labels.refundFull : labels.refundNone}</span>
        </Stage>
      </div>

      <p role="status" aria-live="polite" className="text-[15px] leading-snug font-semibold">
        {result}
      </p>
    </div>
  );
}

const TONE = {
  plain: 'bg-secondary text-secondary-foreground',
  success: 'bg-success-soft text-success-soft-foreground',
  danger: 'bg-danger-soft text-danger-soft-foreground',
} as const;

function Stage({
  label,
  tone,
  className,
  children,
}: {
  label: string;
  tone: keyof typeof TONE;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'border-ink flex min-w-0 flex-1 flex-col gap-1 rounded-xl border-2 px-3 py-2.5',
        TONE[tone],
        className,
      )}
    >
      <span className="text-sm font-semibold opacity-80">{label}</span>
      <span className="font-display flex items-center gap-2 text-base leading-tight font-extrabold">{children}</span>
    </div>
  );
}

function Arrow() {
  return (
    <span aria-hidden="true" className="text-ink flex items-center justify-center self-center">
      <ArrowDown className="size-5 md:hidden" strokeWidth={3} />
      <ArrowRight className="hidden size-5 md:block" strokeWidth={3} />
    </span>
  );
}
