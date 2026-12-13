'use client';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('system');
  const ta = useTranslations('actions');
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <span className="bg-danger-soft text-danger-soft-foreground flex size-14 items-center justify-center rounded-full">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <h1 className="text-xl font-semibold">{t('errorTitle')}</h1>
      <p className="text-muted-foreground text-sm">{t('errorBody')}</p>
      {error.digest ? <p className="text-muted-foreground font-mono text-xs">{error.digest}</p> : null}
      <Button onClick={reset}>
        <RotateCw />
        {ta('retry')}
      </Button>
    </div>
  );
}
