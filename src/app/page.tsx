import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { brand } from '@/lib/brand';
import { getViewer } from '@/lib/auth/viewer';

/**
 * PLACEHOLDER home: the landing page group (see docs/NEXTJS-PLAN.md) owns
 * this file and ports argon's full landing (hero, how it works, FAQ, SEO).
 */
export default async function Home() {
  const viewer = await getViewer();
  // argon: a signed-in user with no zinc account must register first
  if (viewer.status === 'unregistered') redirect('/register');
  const [t, tn] = await Promise.all([getTranslations('shell'), getTranslations('nav')]);

  return (
    <section className="bg-[image:var(--hero)] text-white">
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-6 px-4 py-20 md:py-28">
        <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">{brand.name}</h1>
        <p className="max-w-xl text-lg text-white/85">{t('footerTagline')}</p>
        <Button asChild size="lg" variant="secondary">
          <Link href="/schedules">
            {tn('bookNow')}
            <ArrowRight />
          </Link>
        </Button>
      </div>
    </section>
  );
}
