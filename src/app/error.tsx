'use client';
import { RotateCw } from 'lucide-react';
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
      <h1 className="text-3xl font-extrabold">{t('errorTitle')}</h1>
      <p className="text-muted-foreground text-sm">{t('errorBody')}</p>
      {error.digest ? <p className="text-muted-foreground font-mono text-xs">{error.digest}</p> : null}
      <Button onClick={reset}>
        <RotateCw />
        {ta('retry')}
      </Button>
    </div>
  );
}
