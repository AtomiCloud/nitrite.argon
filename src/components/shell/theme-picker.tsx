'use client';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useTheme } from 'next-themes';
import { useSyncExternalStore } from 'react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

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
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{t('theme')}</span>
      <ToggleGroup
        type="single"
        variant="outline"
        value={mounted ? (theme ?? 'system') : 'system'}
        onValueChange={v => v && setTheme(v)}
        className="w-full"
      >
        <ToggleGroupItem value="light" className="flex-1" aria-label={t('themeLight')}>
          <Sun /> {t('themeLight')}
        </ToggleGroupItem>
        <ToggleGroupItem value="dark" className="flex-1" aria-label={t('themeDark')}>
          <Moon /> {t('themeDark')}
        </ToggleGroupItem>
        <ToggleGroupItem value="system" className="flex-1" aria-label={t('themeSystem')}>
          <Monitor /> {t('themeSystem')}
        </ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
