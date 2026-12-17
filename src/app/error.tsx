'use client';
import { ArrowLeft, RotateCw } from 'lucide-react';
import Link from 'next/link';
import { Mascot } from '@/components/brand/mascot';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('system');
  const ta = useTranslations('actions');
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <Mascot mood="worried" className="w-44 md:w-56" sizes="224px" />
      <h1 className="font-display text-3xl font-extrabold text-balance">{t('errorTitle')}</h1>
      <p className="text-muted-foreground text-sm">{t('errorBody')}</p>
      {error.digest ? <p className="text-muted-foreground font-mono text-xs">{error.digest}</p> : null}
      <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:flex-row">
        <Button onClick={reset} className="max-sm:min-h-11">
          <RotateCw />
          {ta('retry')}
        </Button>
        <Button asChild variant="outline" className="max-sm:min-h-11">
          <Link href="/">
            <ArrowLeft />
            {t('home')}
          </Link>
        </Button>
      </div>
    </div>
  );
}
