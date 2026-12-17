import { FaqStatus } from './status-chip';
import { ListChecks, ShieldCheck, Ticket, Timer, Users, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Chip, faqT, IconTile, panel, type T } from './ui';

const ROWS = [
  { key: 'convenience', icon: Timer },
  { key: 'status', icon: ListChecks },
  { key: 'queue', icon: Users },
  { key: 'safe', icon: ShieldCheck },
] as const satisfies readonly { key: string; icon: LucideIcon }[];

const TicketRow = ({ n, filled }: { n: number; filled: boolean }) => (
  <div className="flex flex-wrap gap-1.5" aria-hidden="true">
    {Array.from({ length: n }, (_, i) => (
      <Ticket
        key={i}
        className={cn('size-7', filled ? 'text-catch fill-catch/25' : 'text-muted-foreground')}
        strokeWidth={2}
        strokeDasharray={filled ? undefined : '3 3'}
      />
    ))}
  </div>
);

/** The worked example from the long answer as labelled rows: date, time, direction, who orders how many, what customer 2 sees. */
export function QueueExampleRows({ t }: { t: T }) {
  return (
    <div className="bg-secondary/60 border-ink/40 flex flex-col gap-2 rounded-xl border-2 border-dashed p-3.5">
      <p className="text-base font-bold">{t('bb.q2.detail.example.title')}</p>
      <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-base">
        {[1, 2, 3, 4, 5, 6].map(n => (
          <div key={n} className="col-span-2 grid grid-cols-subgrid">
            <dt className="font-semibold">{t(`bb.q2.detail.example.rows.r${n}.label`)}</dt>
            <dd>{t(`bb.q2.detail.example.rows.r${n}.value`)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-base">{t('bb.q2.detail.example.then')}</p>
    </div>
  );
}

/** Customer 1's 3 pending tickets, and what customer 2 sees (the example from the long answer), full card width. */
function QueueExample({ t }: { t: T }) {
  const first = 3;
  const second = 5;
  return (
    <figure
      role="img"
      aria-label={t('bb.q2.queueExample.alt')}
      className="bg-secondary/60 border-ink/40 flex flex-col gap-3 rounded-xl border-2 border-dashed p-3.5"
    >
      <figcaption className="text-base font-semibold">{t('bb.q2.queueExample.label')}</figcaption>
      <div className="flex flex-col gap-1.5">
        <p className="text-base font-bold">
          {t('bb.q2.queueExample.customer1')}
          <span className="font-medium opacity-80"> · {t('bb.q2.queueExample.orders', { n: first })}</span>
        </p>
        <TicketRow n={first} filled />
      </div>
      <div className="flex flex-col gap-1.5">
        <p className="text-base font-bold">
          {t('bb.q2.queueExample.customer2')}
          <span className="font-medium opacity-80"> · {t('bb.q2.queueExample.wants', { n: second })}</span>
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Chip tone="warning">{t('bb.q2.queueExample.sees', { n: first })}</Chip>
          <span className="text-base font-semibold">{t('bb.q2.queueExample.choice')}</span>
        </div>
        <TicketRow n={second} filled={false} />
      </div>
    </figure>
  );
}

/** Four reasons, one icon + one line each (instead of four titled paragraphs). */
export async function WhyBuyList() {
  const t = await faqT();
  return (
    <ul className={cn(panel, 'divide-ink/15 flex flex-col divide-y-2 divide-dashed')}>
      {ROWS.map(({ key, icon: Icon }) => (
        <li key={key} className="flex flex-col gap-3 p-4">
          <div className="flex gap-3.5">
            <IconTile className="size-11">
              <Icon className="size-5" aria-hidden="true" />
            </IconTile>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <p className="font-display text-lg leading-tight font-extrabold">{t(`bb.q2.${key}Title`)}</p>
              <p className="text-base leading-snug">{t(`bb.q2.${key}Short`)}</p>
              {key === 'queue' ? <p className="text-base leading-snug">{t('bb.q2.queueScope')}</p> : null}
              {key === 'safe' ? (
                <>
                  <p className="text-base leading-snug">{t('bb.q2.safeKeep')}</p>
                  <p className="text-base leading-snug">{t('bb.q2.safeMarketing')}</p>
                </>
              ) : null}
              {key === 'status' ? (
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <FaqStatus status="Pending" />
                  <FaqStatus status="Buying" />
                  <FaqStatus status="Completed" />
                </div>
              ) : null}
            </div>
          </div>
          {key === 'queue' ? <QueueExample t={t} /> : null}
        </li>
      ))}
    </ul>
  );
}
