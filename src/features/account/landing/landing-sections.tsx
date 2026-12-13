import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  Eye,
  ListChecks,
  MousePointerClick,
  Radar,
  ShieldCheck,
  Star,
  Ticket,
  TrainFront,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { brand } from '@/lib/brand';
import { formatDate } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { landingClaims } from './claims';
import { CtaLink } from './cta-link';
import { timetable } from './timetable';

type T = (key: string, values?: Record<string, string | number>) => string;
const linkClass =
  'text-primary decoration-primary/40 hover:decoration-primary font-medium underline underline-offset-4';

export function SectionHeading({ id, title, lead }: { id: string; title: string; lead?: string }) {
  return (
    <div className="mx-auto mb-8 flex max-w-2xl flex-col gap-2 text-center md:mb-12">
      <h2 id={id} className="text-2xl font-semibold tracking-tight text-balance md:text-4xl">
        {title}
      </h2>
      {lead ? <p className="text-muted-foreground text-pretty">{lead}</p> : null}
    </div>
  );
}

/** Decorative ticket that tells the product story at a glance (hidden from assistive tech). */
export async function HeroTicket() {
  const t = (await getTranslations('accountPages.landing.ticket')) as unknown as T;
  const steps = [
    { icon: MousePointerClick, label: t('ordered'), state: 'done' },
    { icon: Radar, label: t('watching'), state: 'now' },
    { icon: Ticket, label: t('secured'), state: 'next' },
  ] as const;
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-sm select-none">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-white/10 blur-2xl" />
      <div className="bg-card text-card-foreground rotate-2 rounded-3xl p-5 shadow-2xl ring-1 ring-black/5 transition-transform md:hover:rotate-0">
        <div className="text-muted-foreground flex items-center justify-between text-xs font-medium tracking-wide uppercase">
          <span className="flex items-center gap-1.5">
            <TrainFront className="size-4" />
            {brand.name}
          </span>
          <span>{t('shuttle')}</span>
        </div>
        <div className="mt-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-2xl font-semibold tracking-tight">WDL</div>
            <div className="text-muted-foreground text-xs">{brand.stations.woodlands}</div>
          </div>
          <div className="text-muted-foreground flex flex-1 items-center gap-1">
            <span className="border-border h-px flex-1 border-t border-dashed" />
            <TrainFront className="text-primary size-5" />
            <span className="border-border h-px flex-1 border-t border-dashed" />
          </div>
          <div className="text-right">
            <div className="text-2xl font-semibold tracking-tight">JBS</div>
            <div className="text-muted-foreground text-xs">{brand.stations.jb}</div>
          </div>
        </div>
        <div className="border-border my-5 border-t border-dashed" />
        <ol className="flex flex-col gap-3">
          {steps.map(s => (
            <li key={s.label} className="flex items-center gap-3 text-sm">
              <span
                className={
                  s.state === 'done'
                    ? 'bg-success-soft text-success-soft-foreground flex size-8 items-center justify-center rounded-full'
                    : s.state === 'now'
                      ? 'bg-info-soft text-info-soft-foreground flex size-8 items-center justify-center rounded-full ring-2 ring-[var(--info-border)]'
                      : 'bg-secondary text-muted-foreground flex size-8 items-center justify-center rounded-full'
                }
              >
                {s.state === 'done' ? <CheckCircle2 className="size-4" /> : <s.icon className="size-4" />}
              </span>
              <span className={s.state === 'next' ? 'text-muted-foreground' : 'font-medium'}>{s.label}</span>
              {s.state === 'now' ? (
                <span className="bg-info-soft text-info-soft-foreground ml-auto inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium">
                  <span className="bg-info-soft-foreground size-1.5 animate-pulse rounded-full motion-reduce:animate-none" />
                  {t('live')}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export async function HowItWorks() {
  const t = (await getTranslations('accountPages.landing.how')) as unknown as T;
  const steps = [
    { n: 1, icon: CalendarClock },
    { n: 2, icon: Radar },
    { n: 3, icon: BellRing },
  ] as const;
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-20 px-4 py-14 md:py-20">
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="how-title" title={t('heading')} lead={t('lead')} />
        <ol className="grid gap-4 md:grid-cols-3 md:gap-6">
          {steps.map(({ n, icon: Icon }) => (
            <li key={n} className="bg-card relative flex flex-col gap-3 rounded-2xl border p-6 shadow-xs">
              <span className="flex items-center gap-3">
                <span className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-xl">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
                  {t('stepLabel', { n })}
                </span>
              </span>
              <h3 className="text-lg font-semibold">{t(`step${n}.title`)}</h3>
              <p className="text-muted-foreground text-sm leading-6">{t(`step${n}.body`)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export async function Benefits() {
  const [t, tw] = await Promise.all([
    getTranslations('accountPages.landing.benefits'),
    getTranslations('landing.whyChoose'),
  ]);
  const own = t as unknown as T;
  const catalog = tw as unknown as T;
  const items: { icon: typeof Eye; title: string; body: string }[] = [
    { icon: Eye, title: own('queue.title'), body: own('queue.body') },
    { icon: ListChecks, title: own('status.title'), body: own('status.body') },
    { icon: CalendarClock, title: own('preorder.title'), body: own('preorder.body') },
    { icon: Zap, title: catalog('instantUpdates.title'), body: catalog('instantUpdates.body') },
    // Owner-gated claims, see ./claims.ts (OFF by default)
    ...(landingClaims.moneyBack
      ? [{ icon: ShieldCheck, title: catalog('moneyBack.title'), body: catalog('moneyBack.body') }]
      : []),
    ...(landingClaims.successRate
      ? [{ icon: Star, title: catalog('successRate.title'), body: catalog('successRate.body') }]
      : []),
    ...(landingClaims.alwaysOn
      ? [{ icon: Clock, title: catalog('available.title'), body: catalog('available.body') }]
      : []),
  ];
  return (
    <section aria-labelledby="why-title" className="bg-muted/40 border-y px-4 py-14 md:py-20">
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="why-title" title={catalog('heading')} />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map(i => (
            <li key={i.title} className="bg-card flex flex-col gap-2 rounded-2xl border p-5 shadow-xs">
              <i.icon className="text-primary size-6" aria-hidden="true" />
              <h3 className="font-semibold">{i.title}</h3>
              <p className="text-muted-foreground text-sm leading-6">{i.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Renders nothing until the owner adds real reviews (see ./claims.ts). */
export async function Reviews() {
  if (landingClaims.reviews.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations('landing.reviews'), getLocale()]);
  return (
    <section aria-labelledby="reviews-title" className="px-4 py-14 md:py-20">
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="reviews-title" title={t('heading')} />
        <ul className="grid gap-4 md:grid-cols-3">
          {landingClaims.reviews.map(r => (
            <li key={r.name} className="bg-card flex flex-col gap-3 rounded-2xl border p-5 shadow-xs">
              <div className="text-catch flex gap-0.5" role="img" aria-label="5 / 5">
                {Array.from({ length: 5 }, (_, i) => (
                  <Star key={i} className="size-4 fill-current" aria-hidden="true" />
                ))}
              </div>
              <p className="text-sm leading-6">{r.text}</p>
              <p className="text-muted-foreground mt-auto text-xs">
                {r.name} · {formatDate(new Date(r.date), locale as SupportedLocale)}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Faq({ q, children, id }: { q: string; children: React.ReactNode; id?: string }) {
  return (
    <details id={id} className="group bg-card rounded-xl border open:shadow-xs">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
        {q}
        <ChevronDown
          className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </summary>
      <div className="text-muted-foreground flex flex-col gap-3 px-4 pt-1 pb-4 text-sm leading-6">{children}</div>
    </details>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <b className="text-foreground font-semibold">{children}</b>;

export async function FaqSection() {
  const [tf, ta] = await Promise.all([getTranslations('landing.faq'), getTranslations('accountPages.landing')]);
  const t = tf as unknown as T;
  const own = ta as unknown as T;
  const policyLink = (
    <p>
      {t('bb.policyLinkBefore')}{' '}
      <Link href="/policy" className={linkClass}>
        {t('bb.policyLinkText')}
      </Link>
    </p>
  );

  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 px-4 py-14 md:py-20">
      <div className="mx-auto max-w-3xl">
        <SectionHeading id="faq-title" title={t('heading')} />

        <h3 className="mb-3 text-lg font-semibold">{own('faqGeneral')}</h3>
        <div className="flex flex-col gap-2">
          <Faq q={t('bb.q1.question')}>
            <p>{t('bb.q1.answer1')}</p>
            <p>{t('bb.q1.answer2')}</p>
          </Faq>
          <Faq q={t('bb.q2.question')}>
            {(['convenience', 'status', 'queue'] as const).map(k => (
              <div key={k} className="flex flex-col gap-1">
                <p>
                  <B>{t(`bb.q2.${k}Title`)}</B>
                </p>
                <p>{t(`bb.q2.${k}Body${k === 'convenience' ? '' : '1'}`)}</p>
                {k !== 'convenience' ? <p>{t(`bb.q2.${k}Body2`)}</p> : null}
              </div>
            ))}
            <div className="flex flex-col gap-1">
              <p>
                <B>{t('bb.q2.safeTitle')}</B>
              </p>
              <p>{t('bb.q2.safeBody')}</p>
            </div>
          </Faq>
          <Faq q={t('bb.q3.question')}>
            <p>
              {t('bb.q3.answerBefore')}{' '}
              <Link href="/bookings" className={linkClass}>
                {brand.name}
              </Link>{' '}
              {t('bb.q3.answerAfter')}
            </p>
          </Faq>
          <Faq q={t('bb.q4.question')}>
            <p>{t('bb.q4.answer')}</p>
            {policyLink}
          </Faq>
          <Faq q={t('bb.q5.question')}>
            <p>{t('bb.q5.answer')}</p>
            {policyLink}
          </Faq>
          <Faq q={t('bb.q6.question')}>
            <p>{t('bb.q6.answer')}</p>
          </Faq>
          <Faq q={t('bb.q7.question')}>
            <ul className="ml-5 flex list-disc flex-col gap-1.5">
              {[1, 2, 3, 4, 5].map(n => (
                <li key={n}>{t(`bb.q7.item${n}`)}</li>
              ))}
            </ul>
            <p>
              {t('bb.q7.privacyBefore')}{' '}
              <Link href="/privacy" className={linkClass}>
                {t('bb.q7.privacyLinkText')}
              </Link>{' '}
              {t('bb.q7.privacyAfter')}
            </p>
            <p>
              {t('bb.q7.ktmbBefore')}{' '}
              <a
                href="https://www.ktmb.com.my/assets/pdf/2022/customer_privacy_policy.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                {t('bb.q7.ktmbLinkText')}
              </a>
              .
            </p>
          </Faq>
          {/* Owner-gated: needs a real measured number (see ./claims.ts) */}
          {landingClaims.successRate && landingClaims.successRatePercent != null ? (
            <Faq q={t('bb.q8.question')}>
              <p>
                {t('bb.q8.answerBefore')} <B>{landingClaims.successRatePercent}%</B>
                {t('bb.q8.answerAfter')}
              </p>
            </Faq>
          ) : null}
        </div>

        <h3 className="mt-10 mb-3 text-lg font-semibold">{own('faqKtmb')}</h3>
        <div className="flex flex-col gap-2">
          <Faq q={t('ktmb.q1.question')}>
            {[1, 2, 3, 4, 5].map(n => (
              <p key={n}>{t(`ktmb.q1.p${n}`)}</p>
            ))}
            <p>
              {t('ktmb.q1.noteBefore')} <B>{t('ktmb.tenMinutes')}</B> {t('ktmb.q1.noteMiddle')}{' '}
              <B>{t('ktmb.twentyMinutes')}</B> {t('ktmb.q1.noteAfter')}
            </p>
          </Faq>
          <Faq q={t('ktmb.q2.question')} id="timetable">
            <Timetable />
          </Faq>
          <Faq q={t('ktmb.q3.question')}>
            <p>
              <B>{t('ktmb.q3.sgToJohor')}</B> {t('ktmb.twentyMinutes')} {t('ktmb.q3.beforeDeparture')}
            </p>
            <p>
              <B>{t('ktmb.q3.johorToSg')}</B> {t('ktmb.tenMinutes')} {t('ktmb.q3.beforeDeparture')}
            </p>
          </Faq>
          <Faq q={t('ktmb.q4.question')}>
            <p>{t('ktmb.q4.answer')}</p>
          </Faq>
        </div>
      </div>
    </section>
  );
}

async function Timetable() {
  const t = (await getTranslations('landing.faq.ktmb.q2')) as unknown as T;
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="tabular w-full text-sm">
        <caption className="text-muted-foreground bg-muted/40 border-b px-3 py-2 text-left text-xs">
          {t('caption')}
        </caption>
        <thead>
          <tr className="bg-muted/40 text-left">
            <th scope="col" className="text-foreground px-3 py-2 font-semibold">
              {t('sgToJb')}
            </th>
            <th scope="col" className="text-foreground px-3 py-2 font-semibold">
              {t('jbToSg')}
            </th>
          </tr>
        </thead>
        <tbody>
          {timetable.map((r, i) => (
            <tr key={i} className="border-t">
              <td className="px-3 py-1.5">{r.w2j || '—'}</td>
              <td className="px-3 py-1.5">{r.j2w || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export async function FinalCta({ href }: { href: string }) {
  const [t, own, tn] = await Promise.all([
    getTranslations('landing.finalCta'),
    getTranslations('accountPages.landing'),
    getTranslations('nav'),
  ]);
  return (
    <section aria-labelledby="cta-title" className="px-4 pb-16 md:pb-24">
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-5 rounded-3xl bg-[image:var(--hero)] px-6 py-12 text-center text-white shadow-lg md:py-16">
        <h2 id="cta-title" className="text-2xl font-semibold tracking-tight md:text-4xl">
          {t('heading')}
        </h2>
        <p className="max-w-xl text-white/85">{own('finalSubtitle')}</p>
        <CtaLink
          href={href}
          className="bg-catch text-catch-foreground hover:bg-catch/90 focus-visible:ring-ring inline-flex h-12 items-center justify-center rounded-full px-8 text-base font-medium shadow-md focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {tn('bookNow')}
        </CtaLink>
      </div>
    </section>
  );
}
