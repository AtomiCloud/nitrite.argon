'use client';
import { Languages } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { setLocaleCookie } from '@/i18n/actions';
import { SUPPORTED_LOCALES } from '@/lib/i18n/resolve';
import { SEGMENT_FITS, ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';
import { BrandLoader } from '@/components/brand/brand-loader';

const NAMES: Record<string, string> = { en: 'English', zh: '中文', ms: 'Bahasa' };

/** Cookie-backed language switch; re-renders server components in place. */
export function LanguagePicker() {
  const t = useTranslations('shell');
  const locale = useLocale();
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-center gap-2 text-sm font-medium">
        <Languages className="text-muted-foreground size-4" aria-hidden="true" />
        {t('language')}
        {pending ? <BrandLoader className="text-muted-foreground size-3.5" /> : null}
      </span>
      <ToggleGroup
        type="single"
        variant="outline"
        value={locale}
        disabled={pending}
        aria-busy={pending || undefined}
        onValueChange={v => {
          if (!v || v === locale) return;
          start(async () => {
            await setLocaleCookie(v);
            document.documentElement.lang = v;
            router.refresh();
          });
        }}
        className="w-full"
      >
        {SUPPORTED_LOCALES.map(l => (
          <ToggleGroupItem key={l} value={l} lang={l} className={cn('flex-1', SEGMENT_FITS)}>
            {NAMES[l]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
