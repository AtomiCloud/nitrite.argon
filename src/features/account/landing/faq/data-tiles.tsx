import { Lock, MailX, Share2, ShieldOff, UserRoundX, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FaqLinkButton, faqT, panel } from './ui';

const ICONS = [Lock, Share2, ShieldOff, MailX, UserRoundX] as const satisfies readonly LucideIcon[];

/**
 * The five promises, one icon each, in the original wording word for word (they are scoped claims:
 * "at rest in the database", "external parties", "internal staff"), and the two privacy links as 44px buttons.
 */
export async function DataTiles() {
  const t = await faqT();
  return (
    <div className="flex flex-col gap-3">
      <ul aria-label={t('bb.q7.tilesLabel')} className="grid gap-2.5">
        {ICONS.map((Icon, i) => (
          <li key={i} className={cn(panel, 'flex min-h-14 items-center gap-3 px-3.5 py-2.5')}>
            <span className="bg-sun text-sun-foreground border-ink flex size-9 shrink-0 items-center justify-center rounded-lg border-2">
              <Icon className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="text-[15px] leading-snug font-semibold">{t(`bb.q7.item${i + 1}`)}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2.5">
        <FaqLinkButton href="/privacy">{t('bb.q7.privacyCta')}</FaqLinkButton>
        <FaqLinkButton href="https://www.ktmb.com.my/assets/pdf/2022/customer_privacy_policy.pdf" external>
          {t('bb.q7.ktmbCta')}
        </FaqLinkButton>
      </div>
    </div>
  );
}
