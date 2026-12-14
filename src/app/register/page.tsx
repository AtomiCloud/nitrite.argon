import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getViewer } from '@/lib/auth/viewer';
import { RegisterForm } from '@/features/account/register/register-form';
import { Mascot } from '@/components/brand/mascot';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('accountPages.register');
  return { title: t('title'), robots: { index: false } };
}

/**
 * First-login onboarding. argon (root +layout.server.ts): no session → `/`,
 * already registered → `/`, no zinc user → the form. A zinc outage is an error
 * page, not a bounce to the form (deliberate change #2 in NEXTJS-PLAN §5).
 */
export default async function RegisterPage() {
  const v = await getViewer();
  if (v.status === 'anonymous' || v.status === 'ready') redirect('/');
  if (v.status === 'error') throw new Error(v.problem.detail ?? v.problem.title);

  const [t, ta] = await Promise.all([getTranslations('accountPages.register'), getTranslations('auth')]);
  const identity = v.session.email ?? v.session.name;

  return (
    <div className="page-enter px-4 pt-24 pb-8 md:pt-32 md:pb-16">
      <div className="bg-card border-ink shadow-pop-lg relative mx-auto flex w-full max-w-md flex-col gap-6 rounded-[1.75rem] border-2 p-6 md:p-8">
        <Mascot mood="wave" priority className="absolute -top-[5.5rem] right-6 -z-10 w-28" sizes="112px" />
        <div className="flex flex-col gap-3">
          <h1 className="text-2xl font-extrabold md:text-3xl">{t('title')}</h1>
          <p className="text-muted-foreground text-sm leading-6">{ta('chooseUsername')}</p>
        </div>
        <RegisterForm identity={identity} />
      </div>
    </div>
  );
}
