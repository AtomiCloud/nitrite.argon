'use client';
import { Languages } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { LanguagePicker } from './language-picker';
import { ThemePicker } from './theme-picker';

/**
 * Language + theme for signed-out visitors (signed-in users get both inside the
 * account sheet). The old site showed its language picker to everyone, and the
 * landing and legal pages are public in three languages.
 */
export function PreferencesMenu() {
  const t = useTranslations('shell');
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 md:size-9"
          aria-label={t('language')}
          data-testid="preferences-menu"
        >
          <Languages aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-72 flex-col gap-4">
        <LanguagePicker />
        <ThemePicker />
      </PopoverContent>
    </Popover>
  );
}
