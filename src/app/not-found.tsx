import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Mascot } from '@/components/brand/mascot';
import { Button } from '@/components/ui/button';

export default async function NotFound() {
  const t = await getTranslations('system');
  return (
    <div
      data-testid="not-found"
      className="page-enter mx-auto grid max-w-4xl items-center gap-8 px-4 py-16 md:grid-cols-[auto_1fr] md:gap-14 md:py-24"
    >
      <div className="relative mx-auto w-44 md:w-60" data-big-seal>
        <Mascot mood="worried" priority sizes="240px" />
      </div>
      <div className="flex flex-col items-center gap-4 text-center md:items-start md:text-left">
        <p className="font-display text-catch-deep dark:text-catch text-7xl leading-none font-extrabold tracking-tighter md:text-9xl">
          404
        </p>
        <h1 className="font-display text-3xl font-extrabold text-balance md:text-4xl">{t('notFoundTitle')}</h1>
        <p className="text-muted-foreground max-w-sm text-[15px]">{t('notFoundBody')}</p>
        <Button asChild size="lg" className="mt-2">
          <Link href="/">{t('home')}</Link>
        </Button>
      </div>
    </div>
  );
}
