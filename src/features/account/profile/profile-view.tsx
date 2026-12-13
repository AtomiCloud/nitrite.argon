'use client';
import { BellRing, Check, Copy, Info, ShieldCheck, UserRound } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { browserApi } from '@/lib/api/browser';
import { callApi } from '@/lib/api/problem';
import { signInAgain } from '../sign-in-again';
import { emailNotificationsOn } from './email-notifications';

export interface ProfileData {
  userId: string;
  username: string;
  name: string | null;
  email: string | null;
  picture: string | null;
  roles: string[];
  emailNotifications: boolean | null;
}

export function ProfileView({ data }: { data: ProfileData }) {
  const t = useTranslations('profile');
  const tf = useTranslations('fields');
  const tp = useTranslations('accountPages.profile');
  const display = data.name ?? data.username;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 md:py-10">
      <header className="flex items-center gap-4">
        <Avatar className="size-16 md:size-20">
          {data.picture ? <AvatarImage src={data.picture} alt="" referrerPolicy="no-referrer" /> : null}
          <AvatarFallback className="bg-primary text-primary-foreground text-xl font-semibold">
            {display.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="truncate text-2xl font-semibold tracking-tight md:text-3xl">{t('pageTitle')}</h1>
          <p className="text-muted-foreground truncate text-sm">
            {display} · <span className="font-mono">@{data.username}</span>
          </p>
          {data.roles.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label={t('rolesTitle')}>
              {data.roles.map(r => (
                <li key={r}>
                  <Badge variant="secondary" className="gap-1">
                    <ShieldCheck className="size-3" aria-hidden="true" />
                    {r}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </header>

      <section aria-labelledby="profile-notifications" className="bg-card rounded-2xl border shadow-xs">
        <SectionTitle id="profile-notifications" icon={<BellRing className="size-4" />} title={tp('notifications')} />
        <EmailNotificationsRow userId={data.userId} initial={emailNotificationsOn(data.emailNotifications)} />
      </section>

      <section aria-labelledby="profile-account" className="bg-card rounded-2xl border shadow-xs">
        <SectionTitle id="profile-account" icon={<UserRound className="size-4" />} title={tp('account')} />
        <dl className="divide-y">
          <Field label={t('usernameTitle')} value={data.username} help={t('usernameImmutable')} mono />
          <Field label={tf('name')} value={data.name} help={t('nameImmutable')} />
          <Field label={tf('email')} value={data.email} help={t('emailSource')} />
          <Field label={t('userIdTitle')} value={data.userId} help={t('userIdHelp')} mono copy />
        </dl>
      </section>

      {data.roles.length > 0 ? (
        <p className="text-muted-foreground flex items-center gap-2 px-1 text-xs">
          <Info className="size-3.5 shrink-0" aria-hidden="true" />
          {t('rolesDesc')} {t('managedByAdmins')}
        </p>
      ) : null}
    </div>
  );
}

function SectionTitle({ id, icon, title }: { id: string; icon: React.ReactNode; title: string }) {
  return (
    <h2
      id={id}
      className="text-muted-foreground flex items-center gap-2 border-b px-4 py-3 text-xs font-semibold tracking-wide uppercase"
    >
      {icon}
      {title}
    </h2>
  );
}

function Field({
  label,
  value,
  help,
  mono,
  copy,
}: {
  label: string;
  value: string | null | undefined;
  help: string;
  mono?: boolean;
  copy?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3.5">
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
        <dd className={`text-sm break-all ${mono ? 'font-mono' : 'font-medium'}`}>{value || '—'}</dd>
        <p className="text-muted-foreground text-xs">{help}</p>
      </div>
      {copy && value ? <CopyButton value={value} label={label} /> : null}
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const ta = useTranslations('actions');
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-11 shrink-0"
      aria-label={`${ta('copy')}: ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setDone(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setDone(false), 1800);
        } catch {
          // clipboard blocked (insecure origin): nothing useful to do
        }
      }}
    >
      {done ? <Check className="text-success" /> : <Copy />}
    </Button>
  );
}

/**
 * Booking-email opt-out. Optimistic: flip at once, revert on error, ignore
 * taps while saving, then show what zinc stored and refresh the viewer.
 */
function EmailNotificationsRow({ userId, initial }: { userId: string; initial: boolean }) {
  const t = useTranslations('profile');
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [saving, setSaving] = useState(false);
  const labelId = useId();
  const descId = useId();

  async function change(next: boolean) {
    if (saving) return;
    const previous = on;
    setOn(next);
    setSaving(true);
    const r = await callApi(
      () => browserApi().vUserEmailNotificationsUpdate(userId, '1', { enabled: next }),
      t('emailNotificationsError'),
    );
    setSaving(false);
    if (r.ok) {
      const saved = emailNotificationsOn(r.data?.emailNotifications);
      setOn(saved);
      toast.success(t(saved ? 'emailNotificationsOn' : 'emailNotificationsOff'));
      router.refresh();
    } else if (r.problem.status === 401) {
      signInAgain('/profile');
    } else {
      setOn(previous);
      toast.error(t('emailNotificationsError'));
    }
  }

  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span id={labelId} className="text-sm font-semibold">
            {t('emailNotificationsTitle')}
          </span>
          <span id={descId} className="text-muted-foreground text-sm">
            {t('emailNotificationsDesc')}
          </span>
        </div>
        <Switch
          checked={on}
          disabled={saving}
          aria-labelledby={labelId}
          aria-describedby={descId}
          onCheckedChange={v => void change(v === true)}
          className="data-[state=unchecked]:bg-muted-foreground/70"
          data-testid="email-notifications"
        />
      </div>
      <p className="bg-secondary text-secondary-foreground rounded-lg px-3 py-2 text-xs">
        {t('emailNotificationsTicketNote')}
      </p>
    </div>
  );
}
