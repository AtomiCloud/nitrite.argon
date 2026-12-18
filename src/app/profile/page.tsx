import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requireViewer } from '@/lib/auth/viewer';
import { ProfileView } from '@/features/account/profile/profile-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('profile');
  return { title: t('pageTitle') };
}

/**
 * Read-only account page + booking-email opt-out. Only plain, non-secret
 * fields reach the browser: argon also printed the raw access/ID JWTs on
 * local dev, which the Next rebuild drops (tokens never leave the server).
 */
export default async function ProfilePage() {
  const { session, user } = await requireViewer('/profile');
  const p = user.principal;
  return (
    <ProfileView
      data={{
        userId: p.id ?? session.userId,
        username: p.username ?? '',
        name: session.name,
        email: session.email ?? p.email ?? null,
        picture: session.picture,
        roles: session.roles,
        emailNotifications: p.emailNotifications ?? null,
        // zinc always sends a boolean; an older zinc (before PR 35) sends nothing: read that as "never decided"
        marketingConsent: p.marketingConsent ?? null,
        marketingConsentAt: p.marketingConsentAt ?? null,
      }}
    />
  );
}
