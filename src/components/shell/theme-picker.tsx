'use client';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { SEGMENT_FITS, ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

const subscribe = () => () => undefined;

export function ThemePicker() {
  const t = useTranslations('shell');
  const { theme, setTheme } = useTheme();
  // Theme is only known on the client; avoid a hydration mismatch.
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  return (
    // a narrow panel (a 320px phone menu) drops the decorative icons, so every option keeps its words on one line
    <div className="@container flex flex-col gap-2">
      <span className="text-sm font-medium">{t('theme')}</span>
      <ToggleGroup
        type="single"
        variant="outline"
        value={mounted ? (theme ?? 'system') : 'system'}
        onValueChange={v => v && setTheme(v)}
        className="w-full"
        data-testid="theme-picker"
      >
        <ToggleGroupItem value="light" className={cn('flex-1', SEGMENT_FITS)} aria-label={t('themeLight')}>
          <Sun className="@max-[22rem]:hidden" /> {t('themeLight')}
        </ToggleGroupItem>
        <ToggleGroupItem value="dark" className={cn('flex-1', SEGMENT_FITS)} aria-label={t('themeDark')}>
          <Moon className="@max-[22rem]:hidden" /> {t('themeDark')}
        </ToggleGroupItem>
        <ToggleGroupItem value="system" className={cn('flex-1', SEGMENT_FITS)} aria-label={t('themeSystem')}>
          <Monitor className="@max-[22rem]:hidden" /> {t('themeSystem')}
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
