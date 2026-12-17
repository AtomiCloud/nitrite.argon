import { ExternalLink, Lock, MailX, Share2, ShieldOff, UserRoundX, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { faqT, panel } from './ui';

const TILES = [
  { key: 'tile1', icon: Lock },
  { key: 'tile2', icon: Share2 },
  { key: 'tile3', icon: ShieldOff },
  { key: 'tile4', icon: MailX },
  { key: 'tile5', icon: UserRoundX },
] as const satisfies readonly { key: string; icon: LucideIcon }[];

const ctaClass =
  'bg-card text-card-foreground border-ink focus-visible:outline-ink inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold shadow-pop-sm transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';

/** Five promises as five icon tiles, and the two privacy links as real buttons-with-arrows. */
export async function DataTiles() {
  const t = await faqT();
  return (
    <div className="flex flex-col gap-3">
      <ul aria-label={t('bb.q7.tilesLabel')} className="grid gap-2.5 sm:grid-cols-2">
        {TILES.map(({ key, icon: Icon }, i) => (
          <li
            key={key}
            className={cn(
              panel,
              'flex min-h-14 items-center gap-3 px-3.5 py-2.5',
              i === TILES.length - 1 && 'sm:col-span-2',
            )}
          >
            <span className="bg-sun text-sun-foreground border-ink flex size-9 shrink-0 items-center justify-center rounded-lg border-2">
              <Icon className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="text-[15px] leading-snug font-semibold">{t(`bb.q7.${key}`)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2.5">
        <Link href="/privacy" className={ctaClass}>
          {t('bb.q7.privacyCta')}
        </Link>
        <a
          href="https://www.ktmb.com.my/assets/pdf/2022/customer_privacy_policy.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className={ctaClass}
        >
          {t('bb.q7.ktmbCta')}
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
