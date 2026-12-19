'use client';
import {
  AlertTriangle,
  ArrowUpRight,
  CreditCard,
  Plus,
  Ticket,
  Users as UsersIcon,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { CopyButton } from '@/components/ui/copy-button';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Money } from '@/components/data/money';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/data/status-badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import { callApi, problemMessage } from '@/lib/api/problem';
import type { UserRes } from '@/lib/api/core/data-contracts';
import { UserAvatar } from './users-view';
import { UserPayments } from './user-payments';
import { isWipedUser, wipeConflictReason } from './wipe';
import { isMaskedFor } from '@/features/pii/logic';
import { useRevealedEmail } from '@/features/pii/overlay';
import { PiiText } from '@/features/pii/pii-text';
import { RevealButton } from '@/features/pii/reveal-button';

/** Extra roles are tags, not permissions: lowercase slug, 1-64 chars (argon ROLE_FORMAT). */
export const ROLE_FORMAT = /^[a-z0-9_-]{1,64}$/;

/**
 * Admin user detail (Mobbin ref: Stripe customer page): identity header, quick
 * links into the user's data, access roles + tags, wallet, payments, and the
 * PDPA wipe in a danger zone at the very bottom. Port of
 * routes/users/[user_id]/+page.svelte. The page is admin-only (requireAdmin).
 */
export function UserDetail({ user, viewerId }: { user: UserRes; viewerId: string }) {
  const t = useTranslations('admin.users');
  const tw = useTranslations('wallets.card');
  const ta = useTranslations('adminOps.users');
  const f = useFormat();
  const p = user.principal;
  const userId = p.id ?? '';
  const wiped = isWipedUser(p);
  // another user's email arrives masked until staff reveal them (src/features/pii)
  const masked = isMaskedFor({ isAdmin: true, userId: viewerId }, p.id);
  const revealedEmail = useRevealedEmail(p.id, masked);

  const links = [
    { href: `/transactions?userId=${userId}`, label: t('transactions'), icon: CreditCard },
    { href: `/bookings?userId=${userId}`, label: t('bookings'), icon: Ticket },
    { href: `/passengers?userId=${userId}`, label: t('passengers'), icon: UsersIcon },
    { href: `/withdrawals?userId=${userId}`, label: t('withdrawals'), icon: WalletIcon },
  ];

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-4">
        <UserAvatar name={p.username} className="size-14 text-xl" />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="truncate text-2xl font-extrabold md:text-3xl" data-testid="user-name">
            {p.username}
          </h1>
          <p className="text-muted-foreground flex items-center gap-1 font-mono text-xs">
            <span className="break-all">{userId}</span>
            <CopyButton value={userId} label={ta('copyUserId')} className="-my-2" />
          </p>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {p.email ? (
              <span data-testid="user-email">
                <PiiText
                  value={revealedEmail ?? p.email}
                  masked={masked}
                  revealed={revealedEmail !== null}
                  className="break-all"
                />
              </span>
            ) : (
              <span className="break-all">{t('notAvailable')}</span>
            )}
            {wiped ? (
              <StatusBadge tone="danger">{ta('wipedShort')}</StatusBadge>
            ) : p.emailVerified ? (
              <StatusBadge tone="success">{t('verified')}</StatusBadge>
            ) : (
              <StatusBadge tone="warning">{t('unverified')}</StatusBadge>
            )}
          </div>
          {masked && !wiped && p.id ? <RevealButton userId={p.id} className="mt-1 w-fit" /> : null}
        </div>
      </header>

      {wiped ? (
        <Alert variant="destructive">
          <AlertTriangle aria-hidden="true" />
          <AlertTitle>{t('wiped.title')}</AlertTitle>
          <AlertDescription>{ta('wipedBody')}</AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t('userData')}</CardTitle>
          <CardDescription>{t('userDataDescription', { username: p.username ?? '' })}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {links.map(l => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className="hover:bg-accent focus-visible:ring-ring flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
                >
                  <l.icon className="text-primary size-5" aria-hidden="true" />
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {!wiped ? <RolesCard user={user} /> : null}

      <Card>
        <CardHeader>
          <CardTitle>{p.username}</CardTitle>
          <CardDescription className="break-all">{userId}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(
              [
                [tw('usable'), user.wallet.usable],
                [tw('bookingReserve'), user.wallet.bookingReserve],
                [tw('withdrawReserve'), user.wallet.withdrawReserve],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="bg-muted/50 rounded-xl p-3">
                <dt className="text-muted-foreground text-xs font-medium">{label}</dt>
                <dd className="text-lg font-semibold">
                  <Money value={value} />
                </dd>
              </div>
            ))}
          </dl>
          <Button asChild variant="outline" className="self-start">
            <Link href={`/wallets/${user.wallet.id}`}>
              {ta('manageWallet')}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        </CardContent>
      </Card>

      <UserPayments walletId={user.wallet.id} />

      {!wiped ? <DangerZone user={user} /> : null}
    </div>
  );
}

/** Access roles (filled, from the login token) vs tags (outlined, admin-granted, removable). */
function RolesCard({ user }: { user: UserRes }) {
  const t = useTranslations('admin.users');
  const tr = useTranslations('admin.users.rolesCard');
  const ta = useTranslations('adminOps.users');
  const tb = useTranslations('busy');
  const router = useRouter();
  const p = user.principal;
  const userId = p.id ?? '';
  const [addOpen, setAddOpen] = useState(false);
  const [newRole, setNewRole] = useState('');
  const [removeTarget, setRemoveTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = ROLE_FORMAT.test(newRole);
  const roles = p.roles ?? [];
  const extra = p.extraRoles ?? [];

  async function add() {
    if (!valid || busy) return;
    setBusy(true);
    const r = await callApi(() => browserApi().vUserRolesCreate(userId, newRole, '1'), tr('addError'));
    setBusy(false);
    if (!r.ok) {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
      return;
    }
    toast.success(ta('addSuccess', { role: newRole }));
    setAddOpen(false);
    router.refresh();
  }

  async function remove() {
    if (removeTarget == null || busy) return;
    setBusy(true);
    const r = await callApi(() => browserApi().vUserRolesDelete(userId, removeTarget, '1'), tr('removeError'));
    setBusy(false);
    if (!r.ok) {
      console.error(r.problem);
      toast.error(problemMessage(r.problem));
      return;
    }
    toast.success(ta('removeSuccess', { role: removeTarget }));
    setRemoveTarget(null);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{tr('title')}</CardTitle>
        <CardDescription>{ta('rolesDescription')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="flex flex-wrap items-center gap-2" aria-label={tr('title')}>
          {roles.map(r => (
            <li key={`r-${r}`} className="bg-primary/10 text-primary rounded-full px-3 py-1 text-sm font-medium">
              {r}
            </li>
          ))}
          {extra.map(r => (
            <li key={`e-${r}`} className="flex items-center gap-1 rounded-full border py-0.5 pr-0.5 pl-3 text-sm">
              {r}
              <button
                type="button"
                aria-label={tr('removeAria', { role: r })}
                aria-haspopup="dialog"
                onClick={() => setRemoveTarget(r)}
                className="hover:bg-destructive/15 focus-visible:ring-ring flex size-8 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
          {roles.length === 0 && extra.length === 0 ? (
            <li className="text-muted-foreground text-sm">{t('noRoles')}</li>
          ) : null}
        </ul>
        <p className="text-muted-foreground text-sm">{ta('rolesLegend')}</p>
        <Button
          variant="outline"
          className="self-start"
          aria-haspopup="dialog"
          data-testid="role-add"
          onClick={() => {
            setNewRole('');
            setAddOpen(true);
          }}
        >
          <Plus aria-hidden="true" />
          {tr('addTrigger')}
        </Button>
      </CardContent>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="max-w-md">
          <form
            className="flex flex-col gap-4"
            onSubmit={e => {
              e.preventDefault();
              void add();
            }}
          >
            <DialogHeader>
              <DialogTitle>{tr('addTitle')}</DialogTitle>
              <DialogDescription>{tr('addIntro')}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="new-role">{tr('addTrigger')}</Label>
              <Input
                id="new-role"
                className="h-11"
                placeholder={tr('rolePlaceholder')}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={newRole}
                aria-invalid={newRole !== '' && !valid}
                aria-describedby="new-role-error"
                onChange={e => setNewRole(e.target.value.toLowerCase())}
              />
              <p id="new-role-error" className="text-destructive text-sm" hidden={newRole === '' || valid}>
                {tr('roleInvalid')}
              </p>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={!valid} loading={busy} loadingLabel={tb('adding')}>
                {tr('addConfirm')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={removeTarget != null} onOpenChange={o => (o ? null : setRemoveTarget(null))}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{tr('removeTitle')}</DialogTitle>
            <DialogDescription>{ta('removeBody', { role: removeTarget ?? '' })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="destructive" onClick={remove} loading={busy} loadingLabel={tb('removing')}>
              {tr('removeConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/** PDPA wipe (POST User/{id}/wipe): irreversible, so typed username + acknowledgement. */
function DangerZone({ user }: { user: UserRes }) {
  const tw = useTranslations('admin.users.wipe');
  const ta = useTranslations('adminOps.users');
  const tb = useTranslations('busy');
  const router = useRouter();
  const username = user.principal.username ?? '';
  const userId = user.principal.id ?? '';
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const matches = confirm !== '' && confirm === username;

  async function wipe() {
    if (busy) return;
    setBusy(true);
    const r = await callApi(() => browserApi().vUserWipeCreate(userId, '1'), tw('error'));
    setBusy(false);
    if (r.ok) {
      toast.success(tw('success'));
      setOpen(false);
      router.refresh();
      return;
    }
    const reason = wipeConflictReason(r.problem);
    if (reason === 'wallet_not_empty') toast.error(tw('conflict.walletNotEmpty'));
    else if (reason === 'withdrawal_in_flight') toast.error(tw('conflict.withdrawalInFlight'));
    else if (reason === 'already_wiped') {
      // already wiped: reload the detail so the wiped banner shows
      setOpen(false);
      router.refresh();
    } else toast.error(problemMessage(r.problem));
  }

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="text-destructive flex items-center gap-2">
          <AlertTriangle className="size-5" aria-hidden="true" />
          {tw('dangerZoneTitle')}
        </CardTitle>
        <CardDescription>{tw('dangerZoneDescription')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <h3 className="text-destructive font-bold">{tw('deletesHeading')}</h3>
            <ul className="text-muted-foreground flex list-disc flex-col gap-1 pl-5 text-sm">
              <li>{tw('deletesPassengers')}</li>
              <li>{tw('deletesTickets')}</li>
              <li>{tw('deletesIdentity')}</li>
            </ul>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-bold">{tw('keptHeading')}</h3>
            <p className="text-muted-foreground text-sm">{tw('keptBody')}</p>
          </div>
        </div>
        <Alert>
          <AlertTriangle aria-hidden="true" />
          <AlertDescription>{ta('identityReminder')}</AlertDescription>
        </Alert>
        <Button
          variant="destructive"
          className="self-start"
          aria-haspopup="dialog"
          onClick={() => {
            setConfirm('');
            setAck(false);
            setOpen(true);
          }}
        >
          <AlertTriangle aria-hidden="true" />
          {tw('trigger')}
        </Button>
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{tw('dialogTitle')}</DialogTitle>
            <DialogDescription>{tw('dialogBody', { username })}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="wipe-confirm" className="block leading-relaxed font-normal">
                {tw('dialogTypeLead')}
                <code className="bg-muted text-foreground mx-1 rounded px-1.5 py-0.5 font-mono text-sm font-semibold">
                  {username}
                </code>
                {tw('dialogTypeTrail')}
              </Label>
              <Input
                id="wipe-confirm"
                className="h-11"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={confirm}
                aria-invalid={confirm !== '' && !matches}
                aria-describedby="wipe-mismatch"
                onChange={e => setConfirm(e.target.value)}
              />
              <p id="wipe-mismatch" className="text-destructive text-sm" hidden={confirm === '' || matches}>
                {tw('dialogTypeMismatch')}
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Checkbox id="wipe-ack" checked={ack} onCheckedChange={v => setAck(v === true)} className="mt-0.5" />
              <Label htmlFor="wipe-ack" className="cursor-pointer leading-tight font-normal">
                {tw('dialogCannotUndo')}
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="destructive"
              onClick={wipe}
              disabled={!matches || !ack}
              loading={busy}
              loadingLabel={tb('wiping')}
            >
              {tw('dialogConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
