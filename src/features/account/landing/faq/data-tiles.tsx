import { Lock, MailX, Share2, ShieldOff, UserRoundX, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FaqTable } from './faq-table';
import { FaqLinkButton, faqT, IconTile, panel } from './ui';

const ICONS = [Lock, Share2, ShieldOff, MailX, UserRoundX] as const satisfies readonly LucideIcon[];

/** Who gets what, in the order the table lists them. The names are brands, so they are not translated. */
export const PARTIES = ['ktmb', 'airwallex', 'aws', 'google', 'cloudflare'] as const;

/** The masked samples shown under the staff-access tile (the masking itself is built elsewhere). */
export const MASKED_SAMPLES = ['LIM M** L***', 'E76****1B'] as const;

/**
 * The five promises, one short line and one icon each, then a small "who gets what" table: sharing is limited to
 * KTMB, Airwallex, AWS, Google (only for Google sign-in) and Cloudflare (DNS only), and nothing is sold. The long
 * wording is under More detail. The two privacy links are 44px buttons.
 */
export async function DataTiles() {
  const t = await faqT();
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label={t('bb.q7.tilesLabel')} className="grid gap-2.5">
        {ICONS.map((Icon, i) => (
          <li key={i} className={cn(panel, 'flex min-h-14 items-center gap-3 px-3.5 py-2.5')}>
            <IconTile className="size-9">
              <Icon className="size-[18px]" aria-hidden="true" />
            </IconTile>
            <span className="flex min-w-0 flex-col gap-1.5">
              <span className="text-base leading-snug font-semibold">{t(`bb.q7.tile${i + 1}`)}</span>
              {i === 2 ? (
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
              ) : null}
            </span>
          </li>
        ))}
      </ul>
      <FaqTable
        caption={t('bb.q7.table.caption')}
        corner={t('bb.q7.table.corner')}
        columns={[t('bb.q7.table.what'), t('bb.q7.table.why')]}
        rows={PARTIES.map(p => ({
          key: p,
          head: t(`bb.q7.table.parties.${p}.name`),
          cells: [t(`bb.q7.table.parties.${p}.what`), t(`bb.q7.table.parties.${p}.why`)],
        }))}
      />
      <div className="flex flex-wrap gap-2.5">
        <FaqLinkButton href="/privacy">{t('bb.q7.privacyCta')}</FaqLinkButton>
        <FaqLinkButton href="https://www.ktmb.com.my/assets/pdf/2022/customer_privacy_policy.pdf" external>
          {t('bb.q7.ktmbCta')}
        </FaqLinkButton>
      </div>
    </div>
  );
}
