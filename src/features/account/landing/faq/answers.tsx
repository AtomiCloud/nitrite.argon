import { Check } from 'lucide-react';
import { getLocale } from 'next-intl/server';
import { paymentFeatures } from '@/features/cards/gateway';
import { PriorityBadge } from '@/features/trips/priority-badge';
import { AnswerHeading, Steps, TermList } from './blocks';
import { dayRails } from './departures';
import { clock, JOURNEY_MIN } from './ride-model';
import { Painting, type ObjectName } from './illustrations';
import { OUTCOMES, TERMINATE_HOURS, WORD_KEYS } from './status-model';
import { Chip, DetailList, FaqLinkButton, faqT } from './ui';

const hours = { hours: TERMINATE_HOURS };

function PaintedRow({ name, children }: { name: ObjectName; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <Painting name={name} className="size-11 shrink-0" />
      <div className="flex min-w-0 flex-1 flex-col gap-1 pt-1.5">{children}</div>
    </div>
  );
}

const Line = ({ children }: { children: React.ReactNode }) => <p className="text-base leading-snug">{children}</p>;
const Title = ({ children }: { children: React.ReactNode }) => (
  <p className="font-display text-lg leading-tight font-extrabold">{children}</p>
);

/** "How does it work": four numbered steps, then the no-stock line. */
export async function HowSteps() {
  const t = await faqT();
  return (
    <>
      <ol data-sequence aria-label={t('bb.q1.flow.label')} className="grid gap-5 lg:grid-cols-4 lg:gap-4">
        {(['calendar', 'watch', 'ticket', 'mail'] as const).map((name, i) => (
          <li key={name} className="faq-stop relative grid grid-cols-[4rem_1fr] items-center gap-4 lg:block">
            <Painting name={name} className="size-16 lg:mb-4 lg:size-20" />
            <div className="flex flex-col gap-1">
              <Title>{t(`bb.q1.flow.s${i + 1}Title`)}</Title>
              <Line>{t(`bb.q1.flow.s${i + 1}Body`)}</Line>
            </div>
          </li>
        ))}
      </ol>
      <Line>{t('bb.q1.flow.stock')}</Line>
    </>
  );
}

/** "Why buy": four reasons as illustrated rows; the queue example is three numbered steps under the queue reason. */
export async function WhyBuy() {
  const t = await faqT();
  const ex = (k: string, v?: Record<string, number>) => t(`bb.q2.queueExample.${k}`, v);
  return (
    <ul className="flex flex-col gap-6" data-testid="why-buy">
      <li>
        <PaintedRow name="watch">
          <Title>{t('bb.q2.convenienceTitle')}</Title>
          <Line>{t('bb.q2.convenience1')}</Line>
          <Line>{t('bb.q2.convenience2')}</Line>
        </PaintedRow>
      </li>
      <li>
        <PaintedRow name="search">
          <Title>{t('bb.q2.statusTitle')}</Title>
          <Line>{t('bb.q2.statusAnytime')}</Line>
          <Line>{t('bb.q2.statusShort')}</Line>
        </PaintedRow>
      </li>
      <li className="flex flex-col gap-4">
        <PaintedRow name="wait">
          <Title>{t('bb.q2.queueTitle')}</Title>
          <Line>{t('bb.q2.queueShort')}</Line>
          <Line>{t('bb.q2.queueScope')}</Line>
        </PaintedRow>
        <div className="flex flex-col gap-3" data-testid="queue-example">
          <div className="flex flex-col gap-0.5">
            <p className="text-base font-bold">{ex('label')}</p>
            <p className="text-base">
              {ex('date')} · {ex('time')} · {ex('direction')}
            </p>
          </div>
          <Steps
            label={ex('label')}
            items={[
              { title: ex('customer1'), lines: [ex('orders', { n: 3 })] },
              {
                title: ex('customer2'),
                lines: [
                  ex('wants', { n: 5 }),
                  <b key="sees" className="font-bold">
                    {ex('sees', { n: 3 })}
                  </b>,
                ],
              },
              { lines: [ex('then')] },
            ]}
          />
        </div>
      </li>
      <li>
        <PaintedRow name="lock">
          <Title>{t('bb.q2.safeTitle')}</Title>
          <Line>{t('bb.q2.safeShort')}</Line>
          <Line>{t('bb.q2.safeKeep')}</Line>
          <Line>{t('bb.q2.safeMarketing')}</Line>
        </PaintedRow>
      </li>
    </ul>
  );
}

const outcomeArt = {
  queue: 'wait',
  underway: 'watch',
  waiting: 'search',
  booked: 'ticket',
  stopped: 'cancel',
  refunded: 'card',
  returned: 'refund',
  unavailable: 'no-ticket',
  help: 'search',
} as const;
const glossaryArt = {
  priority: 'star',
  standard: 'wait',
  timeslot: 'calendar',
  preorder: 'watch',
  release: 'ticket',
  secured: 'ticket',
  cancel: 'cancel',
  returnTicket: 'refund',
} as const;

async function WalletNote({ returns = false }: { returns?: boolean }) {
  if (!(await paymentFeatures()).walletPurchase) return null;
  const t = await faqT();
  return (
    <div className="grid gap-1" data-testid="wallet-note">
      <Line>{t('bb.q5.wallet')}</Line>
      {returns && <Line>{t('bb.q5.walletReturn')}</Line>}
    </div>
  );
}
export async function StatusMeanings() {
  const t = await faqT();
  return (
    <>
      <TermList
        items={OUTCOMES.map(key => ({
          key,
          painting: outcomeArt[key],
          term: t(`bb.statuses.items.${key}.title`),
          lines: [t(`bb.statuses.items.${key}.line`, hours)],
        }))}
      />
      <WalletNote returns />
    </>
  );
}

/** "What do the words mean": one term, one line. Priority wears the app's own badge. */
export async function WordMeanings() {
  const t = await faqT();
  return (
    <TermList
      items={WORD_KEYS.map(k => ({
        key: k,
        painting: glossaryArt[k],
        term:
          k === 'priority' ? (
            <span className="flex flex-wrap items-center gap-2">
              {t(`bb.words.items.${k}.term`)}
              <span data-status-chip className="inline-flex">
                <PriorityBadge className="text-sm" />
              </span>
            </span>
          ) : (
            t(`bb.words.items.${k}.term`)
          ),
        lines: [t(`bb.words.items.${k}.line`, hours)],
      }))}
    />
  );
}

export async function ChangeByStatus() {
  const t = await faqT();
  return (
    <>
      <ul data-sequence aria-label={t('bb.q4.title')} className="grid gap-6 lg:grid-cols-2">
        {(['before', 'after'] as const).map((phase, i) => (
          <li key={phase} className="flex flex-col items-start gap-2">
            <Painting name={i ? 'ticket' : 'wait'} className="size-16" />
            <AnswerHeading>{t(`bb.q4.${phase}`)}</AnswerHeading>
            <Line>{t(`bb.q4.${phase}Rule`, hours)}</Line>
            {i === 0 ? (
              <>
                <Line>{t('bb.q4.queue')}</Line>
                <Line>{t('bb.q4.again')}</Line>
              </>
            ) : (
              <Line>{t('bb.q5.rows.refund.line2')}</Line>
            )}
          </li>
        ))}
      </ul>
      <div>
        <Line>{t('bb.q4.working')}</Line>
        <Line>{t('bb.q4.ended')}</Line>
        <WalletNote />
      </div>
    </>
  );
}

export async function MoneyByMoment() {
  const t = await faqT();
  return (
    <>
      <ol data-sequence className="grid gap-5">
        {(['none', 'paid', 'refund'] as const).map((key, i) => (
          <li key={key} className="faq-stop relative grid grid-cols-[4rem_1fr] items-start gap-4">
            <Painting name={(['card', 'ticket', 'refund'] as const)[i]} className="size-16" />
            <div className="flex flex-col gap-1">
              <AnswerHeading>{t(`bb.q5.rows.${key}.label`)}</AnswerHeading>
              <Line>{t(`bb.q5.rows.${key}.line`, hours)}</Line>
              <Line>{t(`bb.q5.rows.${key}.line2`, hours)}</Line>
            </div>
          </li>
        ))}
      </ol>
      <WalletNote returns />
      <section className="flex flex-col gap-3" data-testid="money-good">
        <AnswerHeading>{t('bb.q5.goodTitle')}</AnswerHeading>
        <DetailList items={[1, 2, 3, 4, 5, 6].map(n => t(`bb.q5.good.g${n}`))} />
      </section>
    </>
  );
}

const PROMISES = ['lock', 'agreement', 'masked', 'no-mail', 'bin'] as const;

/** Who gets what, in the order the privacy policy lists them. Brand names are not translated; "Partners" is. */
export const PARTIES = ['ktmb', 'airwallex', 'aws', 'googleFonts', 'google', 'cloudflare', 'lark', 'partners'] as const;

/** The masked samples shown under the staff-access line (the masking itself is built elsewhere). */
export const MASKED_SAMPLES = ['LIM M** L***', 'E76****1B'] as const;

/** "How is my data handled": five promises as illustrated rows, then who gets your data (name, what, why), then the links. */
export async function DataHandling() {
  const t = await faqT();
  return (
    <>
      <ul aria-label={t('bb.q7.promisesLabel')} className="flex flex-col gap-4">
        {PROMISES.map((name, i) => (
          <li key={i}>
            <PaintedRow name={name}>
              <Line>{t(`bb.q7.tile${i + 1}`)}</Line>
              {i === 2 ? (
                <>
                  <span className="flex flex-wrap items-center gap-2" data-testid="masked-samples">
                    <span className="sr-only">{t('bb.q7.maskedLabel')}</span>
                    {MASKED_SAMPLES.map(m => (
                      <code
                        key={m}
                        className="bg-secondary text-secondary-foreground border-ink/40 rounded-md border px-2 py-0.5 font-mono text-base font-bold"
                      >
                        {m}
                      </code>
                    ))}
                  </span>
                  <Line>{t('bb.q7.staffAsk')}</Line>
                  <Line>{t('bb.q7.staffWork')}</Line>
                </>
              ) : null}
            </PaintedRow>
          </li>
        ))}
      </ul>
      <section className="flex flex-col gap-3" data-testid="data-who">
        <AnswerHeading>{t('bb.q7.who.title')}</AnswerHeading>
        <TermList
          columns
          label={t('bb.q7.who.title')}
          items={PARTIES.map(p => ({
            key: p,
            term: t(`bb.q7.who.parties.${p}.name`),
            lines: [t(`bb.q7.who.parties.${p}.what`), t(`bb.q7.who.parties.${p}.why`)],
          }))}
        />
      </section>
      <div className="flex flex-wrap gap-2.5">
        <FaqLinkButton href="/privacy">{t('bb.q7.privacyCta')}</FaqLinkButton>
        <FaqLinkButton href="https://www.ktmb.com.my/assets/pdf/2022/customer_privacy_policy.pdf" external>
          {t('bb.q7.ktmbCta')}
        </FaqLinkButton>
      </div>
    </>
  );
}

/** "What are the timeslots": every departure, one plain list per direction (counts from timetable.ts). */
export async function Timeslots() {
  const [t, locale] = await Promise.all([faqT(), getLocale()]);
  const rails = dayRails();
  const dirs = [
    { key: 'sgToJb', rail: rails.sgToJb },
    { key: 'jbToSg', rail: rails.jbToSg },
  ] as const;
  return (
    <>
      {dirs.map(d => (
        <section key={d.key} className="flex flex-col gap-2" data-testid={`slots-${d.key}`}>
          <AnswerHeading>
            {t(`ktmb.q2.${d.key}`)}
            <span className="font-sans text-base font-semibold"> · {t('ktmb.q2.count', { count: d.rail.count })}</span>
          </AnswerHeading>
          <ul
            data-testid={`times-${d.key}`}
            aria-label={t(`ktmb.q2.${d.key}`)}
            className="tabular grid grid-cols-3 gap-x-3 gap-y-1.5 text-base sm:grid-cols-4 md:grid-cols-5"
          >
            {d.rail.minutes.map(m => (
              <li key={m} className="whitespace-nowrap">
                {clock(m, locale)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** "Why the train": the two things the answer compares (traffic, customs), then the 30-minute payoff. */
export async function TrainVsOther() {
  const t = await faqT();
  const c = (k: string) => t(`ktmb.q4.compare.${k}`);
  const pair = (train: string, other: string) => [
    <span key="t" className="flex items-start gap-1.5">
      <Check className="mt-1 size-4 shrink-0" aria-hidden="true" />
      <span>
        <b className="font-bold">{c('train')}:</b> {c(train)}
      </span>
    </span>,
    <span key="o" className="flex items-start gap-1.5 pl-[1.375rem]">
      <span>
        <b className="font-bold">{c('other')}:</b> {c(other)}
      </span>
    </span>,
  ];
  return (
    <>
      <TermList
        items={[
          { key: 'traffic', term: c('trafficRow'), lines: pair('trafficTrain', 'trafficOther') },
          { key: 'customs', term: c('customsRow'), lines: pair('customsTrain', 'customsOther') },
        ]}
      />
      <div className="flex flex-col items-start gap-1.5">
        <Chip tone="success">{t('ktmb.journeyMinutes', { n: JOURNEY_MIN })}</Chip>
        <Line>{t('ktmb.q4.quick', { n: JOURNEY_MIN })}</Line>
      </div>
    </>
  );
}
