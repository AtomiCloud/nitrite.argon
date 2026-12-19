'use client';
import { calendarDateForDisplay } from '@/lib/time/singapore';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/data/data-table';
import { EmptyState } from '@/components/data/empty-state';
import { PageContainer, PageHeader } from '@/components/data/page-header';
import { StatusBadge } from '@/components/data/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { CostPolicyPrincipalRes, CostPrincipalRes, PrioritySettingsRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { cn } from '@/lib/utils';
import { fromZincDate } from '../shared/matchers';
import { BaseCostCard } from './base-cost-card';
import { PolicyDialog } from './policy-dialog';
import { policyToReq } from './policy-form';
import { PrioritySection } from './priority-section';
import { BrandLoader } from '@/components/brand/brand-loader';

export function CostsView({
  costs,
  policies,
  priority,
  timesJToW,
  timesWToJ,
}: {
  costs: CostPrincipalRes[];
  policies: CostPolicyPrincipalRes[];
  priority: PrioritySettingsRes;
  timesJToW: string[];
  timesWToJ: string[];
}) {
  const t = useTranslations('admin.costs');
  const tp = useTranslations('admin.costs.policies');
  const tx = useTranslations('adminOps.costs');
  const tDay = useTranslations('stats.days');
  const tDir = useTranslations('bookings.list');
  const ta = useTranslations('actions');
  const tb = useTranslations('busy');
  const f = useFormat();
  const router = useRouter();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CostPolicyPrincipalRes | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CostPolicyPrincipalRes | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openPolicy = (p: CostPolicyPrincipalRes | null) => {
    setEditing(p);
    setDialogOpen(true);
  };

  function adjustmentText(p: CostPolicyPrincipalRes): string {
    const sign = p.amount >= 0 ? '+' : '−';
    const mag = Math.abs(p.amount);
    return p.isPercentage ? `${sign}${f.number(mag)}%` : `${sign}${f.money(mag)}`;
  }

  // compact render of the non-null match dimensions
  function matchesText(p: CostPolicyPrincipalRes): string {
    const parts: string[] = [];
    const date = fromZincDate(p.matchDate);
    if (date) parts.push(f.calendarDate(calendarDateForDisplay(date)));
    if (p.matchTime) parts.push(f.clock(p.matchTime));
    if (p.matchDayOfWeek) parts.push(tDay(p.matchDayOfWeek.toLowerCase()));
    if (p.matchDirection) parts.push(tDir(p.matchDirection === 'WToJ' ? 'woodlandsToJb' : 'jbToWoodlands'));
    if (p.leadTimeUnderHours != null) parts.push(tp('leadUnder', { hours: p.leadTimeUnderHours }));
    return parts.length === 0 ? tp('matchesAll') : parts.join(' · ');
  }

  function windowText(p: CostPolicyPrincipalRes): string {
    if (p.effectiveAt == null && p.expiresAt == null) return tp('always');
    const from = p.effectiveAt == null ? '' : f.dateTime(p.effectiveAt);
    const to = p.expiresAt == null ? '' : f.dateTime(p.expiresAt);
    if (from && to) return `${from} → ${to}`;
    return from ? tp('fromDate', { date: from }) : tp('untilDate', { date: to });
  }

  // enable/disable via a full-replace PUT (zinc has no PATCH); refresh on error too
  async function toggle(p: CostPolicyPrincipalRes, next: boolean) {
    if (next === p.enabled || togglingId != null) return;
    setTogglingId(p.id);
    const r = await callApi(() => browserApi().vCostPoliciesUpdate(p.id, '1', policyToReq(p, next)), tp('saveError'));
    if (r.ok) toast.success(tp(next ? 'enabledToast' : 'disabledToast'));
    else toast.error(problemMessage(r.problem));
    setTogglingId(null);
    router.refresh();
  }

  async function remove() {
    const p = deleteTarget;
    if (p == null || deleting) return;
    setDeleting(true);
    const r = await callApi(() => browserApi().vCostPoliciesDelete(p.id, '1'), tp('deleteError'));
    setDeleting(false);
    if (r.ok) {
      toast.success(tp('deleteSuccess'));
      router.refresh();
    } else {
      toast.error(problemMessage(r.problem));
    }
    setDeleteTarget(null);
  }

  const columns: Column<CostPolicyPrincipalRes>[] = [
    { key: 'name', header: tp('colName'), cell: p => <span className="font-medium">{p.name}</span> },
    { key: 'matches', header: tp('colMatches'), cell: p => matchesText(p) },
    {
      key: 'adjustment',
      header: tp('colAdjustment'),
      align: 'right',
      // surcharge (>= 0) reads as a cost → danger tone; discount → success
      cell: p => <StatusBadge tone={p.amount >= 0 ? 'danger' : 'success'}>{adjustmentText(p)}</StatusBadge>,
    },
    {
      key: 'window',
      header: tp('colWindow'),
      cell: p => <span className="text-muted-foreground">{windowText(p)}</span>,
    },
    {
      key: 'enabled',
      header: tp('colEnabled'),
      mobile: 'footer',
      cell: p => (
        <span className="inline-flex min-h-11 items-center gap-2 md:min-h-0">
          <Switch
            checked={p.enabled}
            disabled={togglingId != null}
            aria-busy={togglingId === p.id || undefined}
            aria-label={`${tp('colEnabled')}: ${p.name ?? ''}`}
            onCheckedChange={next => void toggle(p, next)}
            data-testid="policy-toggle"
          />
          {togglingId === p.id ? <BrandLoader className="size-3.5" /> : null}
        </span>
      ),
    },
    {
      key: 'actions',
      header: tp('colActions'),
      mobile: 'footer',
      align: 'right',
      cell: p => (
        <span className="inline-flex items-center justify-end">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 md:size-10"
            aria-label={`${tp('edit')}: ${p.name ?? ''}`}
            aria-haspopup="dialog"
            onClick={() => openPolicy(p)}
            data-testid="policy-edit"
          >
            <Pencil aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-destructive size-11 md:size-10"
            aria-label={`${tp('delete')}: ${p.name ?? ''}`}
            aria-haspopup="dialog"
            onClick={() => setDeleteTarget(p)}
            data-testid="policy-delete"
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </span>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader title={tx('pageTitle')} description={tx('pageDescription')} />

      <BaseCostCard current={costs[0]?.cost ?? null} />

      <Card data-testid="policies-card">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <CardTitle>{tp('title')}</CardTitle>
              <CardDescription>{tp('description')}</CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-11 md:h-9"
              aria-haspopup="dialog"
              onClick={() => openPolicy(null)}
              data-testid="policy-add"
            >
              <Plus aria-hidden="true" />
              {tp('addTrigger')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <DataTable
            rows={policies}
            columns={columns}
            rowKey={p => p.id}
            caption={tp('title')}
            empty={<EmptyState title={tp('empty')} />}
          />
        </CardContent>
      </Card>

      {/* remount after router.refresh(): the draft is seeded once from props */}
      <PrioritySection key={JSON.stringify(priority.policies)} settings={priority} />

      {costs.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="cost-history">
          <h2 id="cost-history" className="text-lg font-extrabold">
            {t('history.title')}
          </h2>
          <ul className="surface divide-y" data-testid="cost-history">
            {costs.map((c, i) => (
              <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className={cn('tabular font-medium', i === 0 && 'text-primary')}>{f.money(c.cost)}</span>
                <span className="text-muted-foreground tabular text-sm">{f.dateTime(c.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <PolicyDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        policy={editing}
        timesJToW={timesJToW}
        timesWToJ={timesWToJ}
      />

      <Dialog open={deleteTarget != null} onOpenChange={o => !o && !deleting && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm" data-testid="delete-dialog">
          <DialogHeader>
            <DialogTitle>{tp('deleteTitle')}</DialogTitle>
            <DialogDescription>{tp('deleteBody', { name: deleteTarget?.name ?? '' })}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 sm:h-9"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              {ta('cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="h-11 sm:h-9"
              onClick={() => void remove()}
              loading={deleting}
              loadingLabel={tb('deleting')}
              data-testid="delete-confirm"
            >
              {tp('delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
