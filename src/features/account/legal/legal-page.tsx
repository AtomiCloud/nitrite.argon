import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ListTree } from 'lucide-react';
import { dpoContact } from './contact';
import { paymentFeatures } from '@/features/cards/gateway';
import { walletVisible } from '@/features/cards/model';
import { legalDocs, type Block, type LegalDocName, type Section } from './model';

type T = (key: string) => string;

/**
 * Long-form legal copy (Terms / Privacy / Refund policy). Mobile: a collapsed
 * "On this page" list above the text. Desktop: the same list as a sticky side
 * column. Reading width ~68ch, 16px+ type, headings anchored for sharing.
 */
export async function LegalPage({ doc, updated }: { doc: LegalDocName; updated?: string[] }) {
  const [t, tl] = await Promise.all([getTranslations(`legal.${doc}`), getTranslations('accountPages.legal')]);
  const tt = t as unknown as T;
  // card-only copy while every wallet flag is off (SnatcherSeal); the wallet copy returns when one is switched on
  const sections = legalDocs(!walletVisible(await paymentFeatures()))[doc];
  const titled = sections.filter(s => s.heading != null);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 md:py-14">
      <header className="mb-8 flex max-w-3xl flex-col gap-3 md:mb-12">
        <h1 className="text-3xl font-extrabold text-balance md:text-5xl">{tt('heading')}</h1>
        {updated && updated.length > 0 ? (
          <p className="text-muted-foreground text-sm">{updated.map(k => tt(k)).join(' · ')}</p>
        ) : null}
      </header>

      <div className="grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-14">
        <aside className="lg:order-first">
          <nav aria-label={tl('onThisPage')} className="lg:sticky lg:top-24">
            <details className="surface lg:hidden">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm font-medium">
                <ListTree className="size-4" aria-hidden="true" />
                {tl('onThisPage')}
              </summary>
              <Toc sections={titled} tt={tt} className="border-t px-4 py-3" />
            </details>
            <div className="hidden lg:block">
              <p className="text-muted-foreground mb-3 text-xs font-semibold tracking-wide uppercase">
                {tl('onThisPage')}
              </p>
              <Toc sections={titled} tt={tt} />
            </div>
          </nav>
        </aside>

        <article className="flex max-w-[68ch] flex-col gap-10 text-base leading-7">
          {sections.map(s => (
            <SectionView key={s.id} section={s} tt={tt} tbd={tl('tbd')} />
          ))}
        </article>
      </div>
    </div>
  );
}

function Toc({ sections, tt, className }: { sections: Section[]; tt: T; className?: string }) {
  return (
    <ol className={`flex flex-col gap-1.5 text-sm ${className ?? ''}`}>
      {sections.map((s, i) => (
        <li key={s.id}>
          <a
            href={`#${s.id}`}
            className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex gap-2 rounded-md py-1 focus-visible:ring-2 focus-visible:outline-none"
          >
            <span className="tabular w-5 shrink-0 text-right opacity-60">{i + 1}.</span>
            <span>{tt(s.heading!)}</span>
          </a>
        </li>
      ))}
    </ol>
  );
}

function SectionView({ section, tt, tbd }: { section: Section; tt: T; tbd: string }) {
  const headingId = `${section.id}-heading`;
  return (
    <section id={section.id} aria-labelledby={section.heading ? headingId : undefined} className="scroll-mt-24">
      {section.heading ? (
        <h2 id={headingId} className="mb-3 text-xl font-extrabold md:text-2xl">
          {tt(section.heading)}
        </h2>
      ) : null}
      <div className="flex flex-col gap-3">
        {section.blocks.map((b, i) => (
          <BlockView key={i} block={b} tt={tt} tbd={tbd} />
        ))}
      </div>
    </section>
  );
}

const linkClass =
  'text-primary decoration-primary/40 hover:decoration-primary font-medium underline underline-offset-4';

function BlockView({ block: b, tt, tbd }: { block: Block; tt: T; tbd: string }) {
  switch (b.t) {
    case 'p':
      return <p>{tt(b.k)}</p>;
    case 'h3':
      return <h3 className="mt-3 text-lg font-bold">{tt(b.k)}</h3>;
    case 'ul':
      return (
        <ul className="marker:text-muted-foreground ml-5 flex list-disc flex-col gap-2">
          {b.ks.map(k => (
            <li key={k}>{tt(k)}</li>
          ))}
        </ul>
      );
    case 'ol':
      return (
        <ol className="marker:text-muted-foreground ml-5 flex list-decimal flex-col gap-3 marker:font-medium">
          {b.items.map(i => (
            <li key={i.k} className="pl-1">
              {tt(i.k)}
              {i.subs ? (
                <ul
                  className={`mt-2 flex flex-col gap-2 ${
                    i.subStyle === 'plain' ? 'border-l-2 pl-4' : 'text-muted-foreground ml-1 border-l-2 pl-4'
                  }`}
                >
                  {i.subs.map(s => (
                    <li key={s}>{tt(s)}</li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ol>
      );
    case 'link':
      return (
        <p>
          {tt(b.prefix)}{' '}
          <Link href={b.href} className={linkClass}>
            {tt(b.link)}
          </Link>
          {b.suffix ? (b.suffix === '.' ? '.' : ` ${tt(b.suffix)}`) : null}
        </p>
      );
    case 'contact':
      return (
        <address className="surface flex flex-col gap-1 p-5 text-sm not-italic">
          <span className="font-semibold">{tt('dpoTitle')}</span>
          <Row label={tt('dpoNameLabel')} value={dpoContact.name} tbd={tbd} />
          <Row label={tt('dpoAddressLabel')} value={dpoContact.address} tbd={tbd} />
          <Row label={tt('dpoEmailLabel')} value={dpoContact.email} tbd={tbd} />
          <Row label={tt('dpoMobileLabel')} value={dpoContact.mobile} tbd={tbd} />
        </address>
      );
  }
}

function Row({ label, value, tbd }: { label: string; value: string | null; tbd: string }) {
  return (
    <p>
      <span className="text-muted-foreground">{label}: </span>
      {value ? value : <span className="text-muted-foreground italic">{tbd}</span>}
    </p>
  );
}
