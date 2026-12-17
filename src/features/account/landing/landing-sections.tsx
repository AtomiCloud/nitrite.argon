import { CalendarClock, ChevronDown, ListChecks, MailCheck, Star, Users } from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { Mascot } from '@/components/brand/mascot';
import { LiveDot, Sticker } from '@/components/brand/sticker';
import { Wave } from '@/components/brand/wave';
import { brand } from '@/lib/brand';
import { formatDate } from '@/lib/i18n/format';
import type { SupportedLocale } from '@/lib/i18n/resolve';
import { cn } from '@/lib/utils';
import { landingClaims } from './claims';
import { CtaLink } from './cta-link';
import { faqSealMood, type FaqGroup } from './faq-seals';
import { stepBands, type BandTone } from './step-bands';
import { StepScene } from './step-scenes/step-scene';
import { timetable } from './timetable';

type T = (key: string, values?: Record<string, string | number>) => string;
/** Links inside the FAQ's warm band: ink on sun in both themes. */
const linkClass =
  'text-sun-foreground decoration-sun-foreground/40 hover:decoration-sun-foreground font-bold underline underline-offset-4';

/** Centred section heading, BunnyBooker style (big display title, optional short lead). */
export function SectionHeading({
  id,
  title,
  lead,
  className,
  tone = 'paper',
}: {
  id: string;
  title: string;
  lead?: string;
  className?: string;
  tone?: BandTone | 'sun';
}) {
  return (
    <div className={cn('mx-auto flex max-w-4xl flex-col items-center gap-3 text-center', className)}>
      <h2 id={id} className="text-[2.25rem] leading-[1.02] font-extrabold text-balance md:text-6xl">
        {title}
      </h2>
      {lead ? (
        <p
          className={cn(
            'max-w-2xl text-lg text-pretty md:text-xl',
            tone === 'block'
              ? 'text-block-foreground/80'
              : tone === 'sun'
                ? 'text-sun-foreground/80'
                : 'text-muted-foreground',
          )}
        >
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

/**
 * "How it works": BunnyBooker's five full-width rows, one step per band,
 * alternating navy and paper bands with wavy edges, words and art swapping
 * sides (words lean towards the art). Each illustration is an animated scene.
 */
export async function HowItWorks() {
  const t = (await getTranslations('accountPages.landing.how')) as unknown as T;
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="relative mt-10 scroll-mt-16 md:mt-14">
      {stepBands.map(({ step: n, tone, artFirst, waveIn, waveOut, ruleAbove }) => {
        const block = tone === 'block';
        return (
          <div
            key={n}
            className={cn('relative', block ? 'bg-block text-block-foreground' : 'bg-background text-foreground')}
            data-testid={`how-band-${n}`}
            data-tone={tone}
          >
            {waveIn ? <Wave fill="var(--block)" back={n === 1 ? 'var(--sky)' : undefined} amp={22} /> : null}
            {ruleAbove ? <hr className="mx-auto max-w-6xl border-t-2 border-dashed" /> : null}
            <div className="mx-auto max-w-6xl px-4 pt-12 pb-10 md:py-24">
              {n === 1 ? (
                <SectionHeading
                  id="how-title"
                  title={t('heading')}
                  lead={t('lead')}
                  tone="block"
                  className="mb-8 md:mb-16"
                />
              ) : null}
              <div
                className={cn(
                  'flex flex-col items-center justify-center gap-5 md:gap-12',
                  artFirst ? 'md:flex-row-reverse' : 'md:flex-row',
                )}
                data-testid={`how-step-${n}`}
              >
                <div
                  className={cn(
                    'flex w-full max-w-md flex-col items-center gap-2 text-center md:w-80 md:shrink-0 lg:w-96',
                    artFirst ? 'md:items-start md:text-left' : 'md:items-end md:text-right',
                  )}
                >
                  <p
                    className={cn(
                      'font-display text-[2.75rem] leading-none font-extrabold tracking-tight uppercase md:text-6xl',
                      block ? 'text-sun' : 'text-catch-deep dark:text-catch',
                    )}
                  >
                    {t('stepLabel', { n })}
                  </p>
                  <h3 className="mt-1 text-2xl leading-tight font-bold md:text-3xl">{t(`step${n}.title`)}</h3>
                  <p
                    className={cn(
                      'mt-1 text-base leading-7 text-pretty md:mt-2 md:text-lg md:leading-8',
                      block ? 'text-block-foreground/80' : 'text-muted-foreground',
                    )}
                  >
                    {t(`step${n}.body`)}
                  </p>
                </div>
                <div className="w-full max-w-[22rem] md:w-1/2 md:max-w-[34rem]">
                  <StepScene step={n} />
                </div>
              </div>
            </div>
            {waveOut ? <Wave fill="var(--block)" flip speed="slow" reverse amp={22} className="z-10" /> : null}
          </div>
        );
      })}
    </section>
  );
}

/** "Why choose": BunnyBooker's band of four centred cards (owner-gated claims stay off, see ./claims.ts). */
export async function Benefits() {
  const [t, tw, own] = await Promise.all([
    getTranslations('accountPages.landing.benefits'),
    getTranslations('landing.whyChoose'),
    getTranslations('accountPages.landing'),
  ]);
  const b = t as unknown as T;
  const catalog = tw as unknown as T;
  const items: { title: string; body: string; icon: React.ReactNode }[] = [
    { title: b('queue.title'), body: b('queue.body'), icon: <Users /> },
    { title: b('status.title'), body: b('status.body'), icon: <ListChecks /> },
    { title: b('preorder.title'), body: b('preorder.body'), icon: <CalendarClock /> },
    { title: catalog('instantUpdates.title'), body: catalog('instantUpdates.body'), icon: <MailCheck /> },
    // Owner-gated claims, see ./claims.ts (OFF by default)
    ...(landingClaims.moneyBack
      ? [{ title: catalog('moneyBack.title'), body: catalog('moneyBack.body'), icon: <MailCheck /> }]
      : []),
    ...(landingClaims.successRate
      ? [{ title: catalog('successRate.title'), body: catalog('successRate.body'), icon: <ListChecks /> }]
      : []),
    ...(landingClaims.alwaysOn
      ? [{ title: catalog('available.title'), body: catalog('available.body'), icon: <CalendarClock /> }]
      : []),
  ];
  return (
    <section aria-labelledby="why-title" className="bg-block text-block-foreground relative mt-14 md:mt-16">
      <Wave fill="var(--block)" />
      <div className="mx-auto max-w-6xl px-4 py-16 md:py-20">
        <SectionHeading id="why-title" title={catalog('heading')} lead={own('whyLead')} tone="block" />
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:mt-12 lg:grid-cols-4 lg:gap-6">
          {items.map(i => (
            <li
              key={i.title}
              className="bg-card text-card-foreground border-ink flex flex-col items-center gap-2 rounded-[1.25rem] border-2 px-3 py-4 text-center shadow-[4px_4px_0_0_var(--sun)] sm:gap-3 sm:p-6 sm:shadow-[5px_5px_0_0_var(--sun)]"
            >
              <span
                aria-hidden="true"
                className="bg-catch text-catch-foreground border-ink flex size-11 items-center justify-center rounded-full border-2 sm:size-14 [&_svg]:size-5 sm:[&_svg]:size-6"
              >
                {i.icon}
              </span>
              <h3 className="text-[15px] leading-snug font-bold sm:text-lg md:text-xl">{i.title}</h3>
              <p className="text-muted-foreground text-[13px] leading-5 sm:text-[15px] sm:leading-6">{i.body}</p>
            </li>
          ))}
        </ul>
      </div>
      <Wave fill="var(--block)" flip speed="slow" reverse />
    </section>
  );
}

/** BunnyBooker's "trusted by" numbers row, with true numbers about the shuttle (no unverified business claims). */
export async function Facts() {
  const t = (await getTranslations('accountPages.landing.facts')) as unknown as T;
  const trains = timetable.filter(r => r.w2j).length + timetable.filter(r => r.j2w).length;
  const facts = [
    { value: String(trains), label: t('trainsLabel'), tone: 'text-primary dark:text-foreground' },
    { value: t('rideValue'), label: t('rideLabel'), tone: 'text-catch-deep dark:text-catch' },
    { value: t('refreshValue'), label: t('refreshLabel'), tone: 'text-sky-foreground dark:text-sky' },
  ];
  return (
    <section aria-labelledby="facts-title" className="px-4 pt-24 pb-6 md:pt-32">
      <div className="surface relative mx-auto max-w-5xl px-2 pt-8 pb-5 sm:px-6 sm:pt-10 sm:pb-8 md:px-10">
        <Mascot
          mood="idle"
          className="absolute -top-[3.9rem] right-4 w-20 md:-top-[6.2rem] md:right-12 md:w-32"
          sizes="128px"
        />
        <h2 id="facts-title" className="text-center text-2xl font-extrabold md:text-3xl">
          {t('heading')}
        </h2>
        <dl className="mt-5 grid grid-cols-3 divide-x-2 divide-dashed sm:mt-8">
          {facts.map(f => (
            <div key={f.label} className="flex flex-col-reverse items-center gap-1 px-1.5 py-1 text-center sm:px-6">
              <dt className="text-muted-foreground text-xs leading-4 font-medium sm:text-base sm:leading-6">
                {f.label}
              </dt>
              <dd
                className={cn(
                  'font-display tabular text-[1.9rem] leading-none font-extrabold tracking-tighter sm:text-5xl md:text-6xl',
                  f.tone,
                )}
              >
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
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
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="reviews-title" title={t('heading')} />
        <ul className="-mx-4 mt-10 flex snap-x scrollbar-none gap-4 overflow-x-auto px-4 pb-2">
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
    <details id={id} className="group border-sun-foreground/25 border-b-2 border-dashed">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-[17px] font-semibold transition-opacity hover:opacity-75 [&::-webkit-details-marker]:hidden">
        {q}
        <span className="bg-card text-card-foreground border-ink group-open:bg-block group-open:text-block-foreground flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors">
          <ChevronDown
            className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </span>
      </summary>
      <div className="text-sun-foreground/85 flex flex-col gap-3 pb-6 text-[15px] leading-7">{children}</div>
    </details>
  );
}

/** Centred group title (BunnyBooker's underlined "BunnyBooker" / "KTMB") with its own small seal beside it. */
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
    <div className={cn('flex items-end justify-center gap-3', className)}>
      <Mascot mood={faqSealMood[group]} className="-mb-1 w-16 shrink-0 md:w-20" sizes="80px" />
      <h3 className="decoration-catch-deep pb-2 text-xl font-extrabold underline decoration-[3px] underline-offset-[6px] md:text-2xl">
        {children}
      </h3>
    </div>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <b className="font-bold">{children}</b>;

/** FAQ on a full-width warm band (BunnyBooker's yellow FAQ block), one centred column. */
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
    <section
      id="faq"
      aria-labelledby="faq-title"
      className="bg-sun text-sun-foreground relative mt-24 scroll-mt-20 px-4 pt-14 pb-10 md:mt-32 md:pt-20"
    >
      <Wave fill="var(--sun)" back="var(--catch)" amp={26} className="h-14 md:h-24" />
      <div className="mx-auto max-w-2xl">
        <SectionHeading id="faq-title" title={t('heading')} lead={own('faqLead')} tone="sun" />
        <FaqGroupHeading group="general" className="mt-10">
          {own('faqGeneral')}
        </FaqGroupHeading>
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

        <FaqGroupHeading group="ktmb" className="mt-14">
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
    </section>
  );
}

/** The departures, one row per time slot, both directions side by side (BunnyBooker's table). */
async function Timetable() {
  const t = (await getTranslations('landing.faq.ktmb.q2')) as unknown as T;
  return (
    <div className="bg-card text-card-foreground border-ink overflow-x-auto rounded-xl border-2">
      <table className="tabular w-full text-center text-sm">
        <caption className="text-muted-foreground bg-secondary border-b-2 px-3 py-2 text-xs">{t('caption')}</caption>
        <thead>
          <tr className="bg-secondary/60">
            <th scope="col" className="w-1/2 px-3 py-2 font-bold">
              {t('sgToJb')}
            </th>
            <th scope="col" className="w-1/2 px-3 py-2 font-bold">
              {t('jbToSg')}
            </th>
          </tr>
        </thead>
        <tbody>
          {timetable.map((r, i) => (
            <tr key={i} className="even:bg-secondary/40 border-t">
              <td className="px-3 py-1.5">{r.w2j || '—'}</td>
              <td className="px-3 py-1.5">{r.j2w || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Closing call to action on the same warm band as the FAQ (BunnyBooker), centred; the footer's wave bites into it. */
export async function FinalCta({ href }: { href: string }) {
  const [own, tn] = await Promise.all([getTranslations('accountPages.landing'), getTranslations('nav')]);
  return (
    <section
      aria-labelledby="cta-title"
      data-big-seal
      className="bg-sun text-sun-foreground relative -mb-16 px-4 pt-6 pb-28 md:-mb-24 md:pb-40"
    >
      <div className="border-sun-foreground/25 mx-auto flex max-w-2xl flex-col items-center gap-5 border-t-2 border-dashed pt-12 text-center">
        <Mascot mood="cheer" className="w-36 md:w-44" sizes="176px" />
        <h2 id="cta-title" className="text-4xl leading-[1] font-extrabold text-balance md:text-5xl">
          {own('finalHeading')}
        </h2>
        <p className="text-sun-foreground/85 max-w-xl text-lg font-medium">{own('finalSubtitle')}</p>
        <CtaLink
          href={href}
          className="bg-catch text-catch-foreground border-ink focus-visible:ring-ink mt-1 inline-flex h-14 items-center justify-center rounded-2xl border-2 px-10 text-lg font-bold shadow-[0_4px_0_0_var(--shadow-ink)] transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:translate-y-1 active:shadow-none"
        >
          {tn('bookNow')}
        </CtaLink>
        <p className="text-sun-foreground/75 text-sm">{own('finalNote')}</p>
      </div>
    </section>
  );
}
