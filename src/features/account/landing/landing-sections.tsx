import { ChevronDown, Star } from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Mascot, StepArt } from '@/components/brand/mascot';
import { LiveDot, Sticker } from '@/components/brand/sticker';
import { Wave } from '@/components/brand/wave';
import { brand } from '@/lib/brand';
import { formatDate } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { cn } from '@/lib/utils';
import { landingClaims } from './claims';
import { CtaLink } from './cta-link';
import { faqSealMood, type FaqGroup } from './faq-seals';
import { timetable } from './timetable';

type T = (key: string, values?: Record<string, string | number>) => string;
const linkClass =
  'text-primary decoration-primary/40 hover:decoration-primary font-semibold underline underline-offset-4 dark:text-foreground';

/** Left-aligned section heading with an optional eyebrow (no centred title + grey subtitle stack). */
export function SectionHeading({
  id,
  title,
  lead,
  eyebrow,
  className,
  invert = false,
}: {
  id: string;
  title: string;
  lead?: string;
  eyebrow?: string;
  className?: string;
  invert?: boolean;
}) {
  return (
    <div className={cn('flex max-w-2xl flex-col gap-3', className)}>
      {eyebrow ? (
        <p
          className={cn(
            'text-xs font-bold tracking-[0.16em] uppercase',
            invert ? 'text-sun' : 'text-catch-deep dark:text-catch',
          )}
        >
          {eyebrow}
        </p>
      ) : null}
      <h2 id={id} className="text-[2rem] leading-[1.02] font-extrabold text-balance md:text-5xl">
        {title}
      </h2>
      {lead ? (
        <p className={cn('text-lg text-pretty', invert ? 'text-block-foreground/80' : 'text-muted-foreground')}>
          {lead}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Hero art: the mascot with tilted stickers and a small live "order status"
 * card that tells the product story (Town / MANA refs). Decorative.
 */
export async function HeroArt() {
  const [t, own] = await Promise.all([
    getTranslations('accountPages.landing.ticket'),
    getTranslations('accountPages.landing'),
  ]);
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-[26rem] select-none">
      <div className="bg-sun/70 absolute inset-x-[8%] top-[10%] bottom-[6%] -z-10 rounded-[46%_54%_48%_52%/55%_45%_55%_45%]" />
      <Mascot mood="wave" priority className="w-full" sizes="(min-width: 1024px) 416px, 70vw" />
      <Sticker tone="catch" tilt={-9} float className="absolute top-[6%] -left-2 md:-left-6">
        SG ⇄ JB
      </Sticker>
      <Sticker tone="card" tilt={7} float className="absolute top-[30%] -right-3 md:-right-8">
        {own('heroSticker')}
      </Sticker>
      <div className="bg-card border-ink shadow-pop absolute -bottom-4 -left-4 flex w-56 flex-col gap-2 rounded-2xl border-2 p-3 text-sm md:-left-12">
        <div className="text-muted-foreground flex items-center justify-between text-[11px] font-bold tracking-wider uppercase">
          <span>{t('shuttle')}</span>
          <span className="text-sky-foreground bg-sky-soft inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 normal-case">
            <LiveDot className="text-sky" />
            {t('live')}
          </span>
        </div>
        <div className="font-display flex items-baseline justify-between text-xl font-extrabold">
          <span>WDL</span>
          <span className="text-muted-foreground relative mx-2 h-px flex-1 overflow-hidden border-t-2 border-dashed">
            <span className="train-run bg-catch absolute -top-[5px] left-1/2 size-2 rounded-full" />
          </span>
          <span>JBS</span>
        </div>
        <ol className="flex items-center gap-1.5 text-[11px] font-semibold">
          <li className="bg-success-soft text-success-soft-foreground rounded-full px-2 py-0.5">✓ {t('ordered')}</li>
          <li className="bg-sky-soft text-sky-foreground rounded-full px-2 py-0.5">{t('watching')}</li>
        </ol>
      </div>
    </div>
  );
}

/** Five illustrated steps on a full-bleed navy block with wavy edges (BunnyBooker / FLORA / Fluz refs). */
export async function HowItWorks() {
  const t = (await getTranslations('accountPages.landing.how')) as unknown as T;
  const steps = [1, 2, 3, 4, 5] as const;
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-title"
      className="bg-block text-block-foreground relative mt-14 scroll-mt-20 md:mt-20"
    >
      <Wave fill="var(--block)" back="var(--sky)" />
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-16 md:pt-16 md:pb-24">
        <SectionHeading id="how-title" title={t('heading')} lead={t('lead')} invert />
        <ol className="mt-10 flex flex-col gap-14 md:mt-16 md:gap-6">
          {steps.map(n => {
            const flip = n % 2 === 0;
            return (
              <li key={n} className="grid items-center gap-6 md:grid-cols-2 md:gap-12" data-testid={`how-step-${n}`}>
                <div className={cn('flex flex-col gap-3', flip ? 'reveal-right md:order-2' : 'reveal-left')}>
                  <span
                    className="font-display text-sun text-[5.5rem] leading-[0.8] font-extrabold tracking-tighter md:text-[8rem]"
                    aria-hidden="true"
                  >
                    {String(n).padStart(2, '0')}
                  </span>
                  <p className="text-block-foreground/60 text-xs font-bold tracking-[0.16em] uppercase">
                    {t('stepLabel', { n })}
                  </p>
                  <h3 className="text-2xl leading-tight font-extrabold md:text-4xl">{t(`step${n}.title`)}</h3>
                  <p className="text-block-foreground/80 max-w-md text-base leading-7 md:text-lg">
                    {t(`step${n}.body`)}
                  </p>
                </div>
                <div className={cn('reveal', flip ? 'md:order-1' : '')}>
                  <div className="step-float mx-auto max-w-[22rem] md:max-w-[28rem]">
                    <StepArt step={n} />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <Wave fill="var(--block)" flip speed="slow" reverse />
    </section>
  );
}

/** Big true numbers about the shuttle itself (no unverified business claims). */
export async function Facts() {
  const t = (await getTranslations('accountPages.landing.facts')) as unknown as T;
  const trains = timetable.filter(r => r.w2j).length + timetable.filter(r => r.j2w).length;
  const facts = [
    { value: String(trains), label: t('trainsLabel'), tone: 'text-primary dark:text-foreground' },
    { value: t('rideValue'), label: t('rideLabel'), tone: 'text-catch-deep dark:text-catch' },
    { value: t('refreshValue'), label: t('refreshLabel'), tone: 'text-sky-foreground dark:text-sky' },
  ];
  return (
    <section aria-labelledby="facts-title" className="px-4 pt-24 pb-8 md:pt-32">
      <div className="mx-auto max-w-6xl">
        <h2 id="facts-title" className="text-muted-foreground mb-6 text-sm font-bold tracking-[0.16em] uppercase">
          {t('heading')}
        </h2>
        <dl className="grid gap-8 sm:grid-cols-3 sm:gap-0 sm:divide-x-2 sm:divide-dashed">
          {facts.map(f => (
            <div key={f.label} className="reveal flex flex-col-reverse gap-1 sm:px-8 sm:first:pl-0">
              <dt className="text-muted-foreground text-base font-medium">{f.label}</dt>
              <dd className={cn('font-display tabular text-6xl font-extrabold tracking-tighter md:text-7xl', f.tone)}>
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Asymmetric "why": a statement on the left, a numbered list on the right (no icon-card grid). */
export async function Benefits() {
  const [t, tw, own] = await Promise.all([
    getTranslations('accountPages.landing.benefits'),
    getTranslations('landing.whyChoose'),
    getTranslations('accountPages.landing'),
  ]);
  const b = t as unknown as T;
  const catalog = tw as unknown as T;
  const items: { title: string; body: string }[] = [
    { title: b('queue.title'), body: b('queue.body') },
    { title: b('status.title'), body: b('status.body') },
    { title: b('preorder.title'), body: b('preorder.body') },
    { title: catalog('instantUpdates.title'), body: catalog('instantUpdates.body') },
    // Owner-gated claims, see ./claims.ts (OFF by default)
    ...(landingClaims.moneyBack ? [{ title: catalog('moneyBack.title'), body: catalog('moneyBack.body') }] : []),
    ...(landingClaims.successRate ? [{ title: catalog('successRate.title'), body: catalog('successRate.body') }] : []),
    ...(landingClaims.alwaysOn ? [{ title: catalog('available.title'), body: catalog('available.body') }] : []),
  ];
  return (
    <section aria-labelledby="why-title" className="px-4 py-16 md:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[0.9fr_1.1fr] md:gap-16">
        <div className="flex flex-col gap-6 md:sticky md:top-28 md:self-start">
          <SectionHeading id="why-title" eyebrow={catalog('heading')} title={own('whyHeading')} lead={own('whyLead')} />
          <Mascot mood="idle" className="hidden w-44 md:block" sizes="176px" />
        </div>
        <ol className="flex flex-col">
          {items.map((i, idx) => (
            <li
              key={i.title}
              className="reveal grid grid-cols-[3rem_1fr] gap-x-4 border-t-2 border-dashed py-6 first:border-t-0 first:pt-0 md:grid-cols-[4rem_1fr]"
            >
              <span
                aria-hidden="true"
                className="font-display text-catch-deep dark:text-catch text-3xl leading-none font-extrabold md:text-4xl"
              >
                {idx + 1}.
              </span>
              <div className="flex flex-col gap-1.5">
                <h3 className="text-xl font-bold md:text-2xl">{i.title}</h3>
                <p className="text-muted-foreground text-base leading-7">{i.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** Renders nothing until the owner adds real reviews (see ./claims.ts). Klarna-style split layout. */
export async function Reviews() {
  if (landingClaims.reviews.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations('landing.reviews'), getLocale()]);
  const tones = ['bg-block text-block-foreground', 'bg-sun text-sun-foreground', 'bg-sky-soft text-sky-foreground'];
  return (
    <section aria-labelledby="reviews-title" className="px-4 py-16 md:py-24">
      <div className="mx-auto grid max-w-6xl gap-8 md:grid-cols-[0.7fr_1.3fr]">
        <SectionHeading id="reviews-title" title={t('heading')} />
        <ul className="-mx-4 flex snap-x scrollbar-none gap-4 overflow-x-auto px-4 pb-2">
          {landingClaims.reviews.map((r, i) => (
            <li
              key={r.name}
              className={cn(
                'flex min-h-56 w-72 shrink-0 snap-start flex-col gap-4 rounded-[1.5rem] p-6',
                tones[i % tones.length],
              )}
            >
              <div className="flex gap-0.5" role="img" aria-label="5 / 5">
                {Array.from({ length: 5 }, (_, k) => (
                  <Star key={k} className="size-4 fill-current" aria-hidden="true" />
                ))}
              </div>
              <p className="font-display text-lg leading-snug font-semibold">“{r.text}”</p>
              <p className="mt-auto text-sm opacity-75">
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
    <details id={id} className="group border-b-2 border-dashed">
      <summary className="hover:text-primary dark:hover:text-sky flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[17px] font-semibold transition-colors [&::-webkit-details-marker]:hidden">
        {q}
        <span className="bg-secondary group-open:bg-primary group-open:text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full transition-colors">
          <ChevronDown
            className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </span>
      </summary>
      <div className="text-muted-foreground flex flex-col gap-3 pb-6 text-[15px] leading-7">{children}</div>
    </details>
  );
}

/** Group heading with its own small seal sitting on the dashed rule (decorative; fixed box, so no layout shift). */
function FaqGroupHeading({
  group,
  children,
  className,
}: {
  group: FaqGroup;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-end justify-between gap-4', className)}>
      <h3 className="text-catch-deep dark:text-catch pb-2 text-xs font-bold tracking-[0.16em] uppercase">{children}</h3>
      <Mascot mood={faqSealMood[group]} className="-mb-px w-[4.5rem] shrink-0 md:w-20" sizes="80px" />
    </div>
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
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 px-4 py-16 md:py-24">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[0.8fr_1.2fr] md:gap-16">
        <div className="flex flex-col gap-6 md:sticky md:top-28 md:self-start">
          <SectionHeading id="faq-title" title={t('heading')} lead={own('faqLead')} />
        </div>
        <div>
          <FaqGroupHeading group="general">{own('faqGeneral')}</FaqGroupHeading>
          <div className="flex flex-col">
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

          <FaqGroupHeading group="ktmb" className="mt-12">
            {own('faqKtmb')}
          </FaqGroupHeading>
          <div className="flex flex-col">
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
      </div>
    </section>
  );
}

async function Timetable() {
  const t = (await getTranslations('landing.faq.ktmb.q2')) as unknown as T;
  return (
    <div className="overflow-x-auto rounded-xl border-2">
      <table className="tabular w-full text-sm">
        <caption className="text-muted-foreground bg-secondary border-b-2 px-3 py-2 text-left text-xs">
          {t('caption')}
        </caption>
        <thead>
          <tr className="bg-secondary/60 text-left">
            <th scope="col" className="text-foreground px-3 py-2 font-bold">
              {t('sgToJb')}
            </th>
            <th scope="col" className="text-foreground px-3 py-2 font-bold">
              {t('jbToSg')}
            </th>
          </tr>
        </thead>
        <tbody>
          {timetable.map((r, i) => (
            <tr key={i} className="border-t">
              <td className="text-foreground px-3 py-1.5">{r.w2j || '—'}</td>
              <td className="text-foreground px-3 py-1.5">{r.j2w || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Full-bleed coral block that the footer's navy wave bites into. */
export async function FinalCta({ href }: { href: string }) {
  const [own, tn] = await Promise.all([getTranslations('accountPages.landing'), getTranslations('nav')]);
  return (
    <section
      aria-labelledby="cta-title"
      data-big-seal
      className="bg-catch text-catch-foreground relative mt-16 -mb-16 md:mt-20 md:-mb-24"
    >
      <Wave fill="var(--catch)" />
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 pt-10 pb-28 md:grid-cols-[1fr_auto] md:pt-12 md:pb-40">
        <div className="flex flex-col items-start gap-5">
          <h2 id="cta-title" className="text-4xl leading-[1] font-extrabold text-balance md:text-6xl">
            {own('finalHeading')}
          </h2>
          <p className="max-w-xl text-lg font-medium opacity-85">{own('finalSubtitle')}</p>
          <CtaLink
            href={href}
            className="bg-block text-block-foreground focus-visible:ring-ink inline-flex h-14 items-center justify-center rounded-2xl px-8 text-lg font-bold shadow-[0_4px_0_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:translate-y-1 active:shadow-none"
          >
            {tn('bookNow')}
          </CtaLink>
        </div>
        <Mascot mood="cheer" className="mx-auto w-44 md:w-64" sizes="256px" />
      </div>
    </section>
  );
}
