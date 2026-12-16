import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Mascot } from '@/components/brand/mascot';
import { Button } from '@/components/ui/button';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('system');
  return { title: t('signInUnavailableTitle'), robots: { index: false, follow: false } };
}

/** Shown instead of Logto's hosted sign-in while the Logto app is not configured (see signInEnabled). */
export default async function SignInUnavailablePage() {
  const t = await getTranslations('system');
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center">
      <Mascot mood="worried" className="w-32" sizes="128px" />
      <h1 className="text-2xl font-extrabold" data-testid="sign-in-unavailable">
        {t('signInUnavailableTitle')}
      </h1>
      <p className="text-muted-foreground text-sm">{t('signInUnavailableBody')}</p>
      <Button asChild>
        <Link href="/">{t('home')}</Link>
      </Button>
    </div>
  );
}
