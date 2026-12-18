import {
  Check,
  ListChecks,
  Lock,
  MailX,
  PackageX,
  Share2,
  ShieldCheck,
  ShieldOff,
  Timer,
  UserRoundX,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { getLocale } from 'next-intl/server';
import { PriorityBadge } from '@/features/trips/trip-bits';
import { AnswerHeading, StatusRows, Steps, TermList } from './blocks';
import { dayRails } from './departures';
import { clock, JOURNEY_MIN } from './ride-model';
import { FaqStatus } from './status-chip';
import { ACTION_GROUPS, MONEY_PHASES, STATUS_PATH, TERMINATE_HOURS, WORD_KEYS } from './status-model';
import { Chip, DetailList, FaqLinkButton, faqT, IconTile } from './ui';

const hours = { hours: TERMINATE_HOURS };

/** An icon, then a short title and its lines: the shape of "why buy" and of the privacy promises. */
function IconRow({ icon: Icon, children }: { icon: LucideIcon; children: React.ReactNode }) {
  return (
    <div className="flex gap-3.5">
      <IconTile className="size-10">
        <Icon className="size-5" aria-hidden="true" />
      </IconTile>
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
      <Steps
        label={t('bb.q1.flow.label')}
        items={[1, 2, 3, 4].map(n => ({ title: t(`bb.q1.flow.s${n}Title`), lines: [t(`bb.q1.flow.s${n}Body`)] }))}
      />
      <IconRow icon={PackageX}>
        <Line>{t('bb.q1.flow.stock')}</Line>
      </IconRow>
    </>
  );
}

/** "Why buy": four reasons as icon rows; the queue example is three numbered steps under the queue reason. */
export async function WhyBuy() {
  const t = await faqT();
  const ex = (k: string, v?: Record<string, number>) => t(`bb.q2.queueExample.${k}`, v);
  return (
    <ul className="flex flex-col gap-6" data-testid="why-buy">
      <li>
        <IconRow icon={Timer}>
          <Title>{t('bb.q2.convenienceTitle')}</Title>
          <Line>{t('bb.q2.convenience1')}</Line>
          <Line>{t('bb.q2.convenience2')}</Line>
        </IconRow>
      </li>
      <li>
        <IconRow icon={ListChecks}>
          <Title>{t('bb.q2.statusTitle')}</Title>
          <Line>{t('bb.q2.statusAnytime')}</Line>
          <Line>{t('bb.q2.statusShort')}</Line>
          <span className="mt-1 flex flex-wrap gap-2">
            <FaqStatus status="Pending" />
            <FaqStatus status="Buying" />
            <FaqStatus status="Completed" />
          </span>
        </IconRow>
      </li>
      <li className="flex flex-col gap-4">
        <IconRow icon={Users}>
          <Title>{t('bb.q2.queueTitle')}</Title>
          <Line>{t('bb.q2.queueShort')}</Line>
          <Line>{t('bb.q2.queueScope')}</Line>
        </IconRow>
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
        <IconRow icon={ShieldCheck}>
          <Title>{t('bb.q2.safeTitle')}</Title>
          <Line>{t('bb.q2.safeShort')}</Line>
          <Line>{t('bb.q2.safeKeep')}</Line>
          <Line>{t('bb.q2.safeMarketing')}</Line>
        </IconRow>
      </li>
    </ul>
  );
}

/** "What does my booking status mean": the usual path as steps, then how a booking can end, then the rare checks. */
export async function StatusMeanings() {
  const t = await faqT();
  const line = (s: string) => t(`bb.statuses.status.${s}`, hours);
  return (
    <>
      <section className="flex flex-col gap-3" data-testid="status-usual">
        <AnswerHeading>{t('bb.statuses.groups.usual')}</AnswerHeading>
        <Steps items={STATUS_PATH.usual.map(s => ({ title: <FaqStatus status={s} />, lines: [line(s)] }))} />
      </section>
      <section className="flex flex-col gap-3" data-testid="status-ended">
        <AnswerHeading>{t('bb.statuses.groups.ended')}</AnswerHeading>
        <TermList items={STATUS_PATH.ended.map(s => ({ key: s, term: <FaqStatus status={s} />, lines: [line(s)] }))} />
      </section>
      <section className="flex flex-col gap-3" data-testid="status-rare">
        <AnswerHeading>{t('bb.statuses.groups.rare')}</AnswerHeading>
        <TermList items={STATUS_PATH.rare.map(s => ({ key: s, term: <FaqStatus status={s} />, lines: [line(s)] }))} />
      </section>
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

/** "Can I change my order": what you can do, by status (from the same model the tests pin to the product). */
export async function ChangeByStatus() {
  const t = await faqT();
  const lines: Record<(typeof ACTION_GROUPS)[number]['kind'], string[]> = {
    cancel: [t('bb.q4.byStatus.pending'), t('bb.q4.byStatus.pendingQueue'), t('bb.q4.byStatus.pendingAgain')],
    terminate: [t('bb.q4.byStatus.completed', hours)],
    working: [t('bb.q4.byStatus.working')],
    ended: [t('bb.q4.byStatus.ended')],
  };
  return (
    <StatusRows
      label={t('bb.q4.byStatus.title')}
      rows={ACTION_GROUPS.map(g => ({ key: g.kind, statuses: g.statuses, lines: lines[g.kind] }))}
    />
  );
}

/** "Are refunds allowed": what happens to your money, grouped by the moment (before we buy, after, ended, checked). */
export async function MoneyByMoment() {
  const t = await faqT();
  return (
    <>
      {MONEY_PHASES.map(p => (
        <section key={p.phase} className="flex flex-col gap-3" data-testid={`money-${p.phase}`}>
          <AnswerHeading>{t(`bb.q5.phases.${p.phase}`)}</AnswerHeading>
          <StatusRows
            label={t(`bb.q5.phases.${p.phase}`)}
            rows={p.rows.map(r => ({
              key: r.row,
              statuses: r.statuses,
              outcome: t(`bb.q5.rows.${r.row}.label`),
              lines: [
                t(`bb.q5.rows.${r.row}.line`, hours),
                ...(r.second ? [t(`bb.q5.rows.${r.row}.line2`, hours)] : []),
              ],
            }))}
          />
        </section>
      ))}
      <section className="flex flex-col gap-3" data-testid="money-good">
        <AnswerHeading>{t('bb.q5.goodTitle')}</AnswerHeading>
        <DetailList items={[1, 2, 3, 4, 5, 6].map(n => t(`bb.q5.good.g${n}`))} />
      </section>
    </>
  );
}

const PROMISES = [Lock, Share2, ShieldOff, MailX, UserRoundX] as const satisfies readonly LucideIcon[];

/** Who gets what, in the order the privacy policy lists them. Brand names are not translated; "Partners" is. */
export const PARTIES = ['ktmb', 'airwallex', 'aws', 'googleFonts', 'google', 'cloudflare', 'lark', 'partners'] as const;

/** The masked samples shown under the staff-access line (the masking itself is built elsewhere). */
export const MASKED_SAMPLES = ['LIM M** L***', 'E76****1B'] as const;

/** "How is my data handled": five promises as icon rows, then who gets your data (name, what, why), then the links. */
export async function DataHandling() {
  const t = await faqT();
  return (
    <>
      <ul aria-label={t('bb.q7.promisesLabel')} className="flex flex-col gap-4">
        {PROMISES.map((Icon, i) => (
          <li key={i}>
            <IconRow icon={Icon}>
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
            </IconRow>
          </li>
        ))}
      </ul>
      <section className="flex flex-col gap-3" data-testid="data-who">
        <AnswerHeading>{t('bb.q7.who.title')}</AnswerHeading>
        <TermList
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
