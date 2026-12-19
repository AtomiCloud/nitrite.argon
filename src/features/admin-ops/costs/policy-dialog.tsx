'use client';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { browserApi } from '@/lib/api/browser';
import type { CostPolicyPrincipalRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import type { MatcherErrorKey } from '../shared/matchers';
import { SlotMatchersFields } from '../shared/slot-matchers';
import { HALF_HOURS, withValue } from '../shared/times';
import {
  buildPolicyReq,
  seedPolicy,
  validatePolicy,
  type CostPolicyDraft,
  type CostPolicyErrorKey,
} from './policy-form';

/**
 * Add/edit dialog for one cost policy. The form is mounted only while the
 * dialog is open (`PolicyForm` is keyed by the policy), so it re-seeds on
 * every open exactly like argon's seed-on-open.
 */
export function PolicyDialog({
  open,
  onOpenChange,
  policy,
  timesJToW,
  timesWToJ,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  policy: CostPolicyPrincipalRes | null;
  timesJToW: string[];
  timesWToJ: string[];
}) {
  const t = useTranslations('admin.costs.policies');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" data-testid="policy-dialog">
        <DialogHeader>
          <DialogTitle>{policy == null ? t('addTitle') : t('editTitle')}</DialogTitle>
          <DialogDescription>{t('dialogIntro')}</DialogDescription>
        </DialogHeader>
        {open ? (
          <PolicyForm
            key={policy?.id ?? 'new'}
            policy={policy}
            timesJToW={timesJToW}
            timesWToJ={timesWToJ}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PolicyForm({
  policy,
  timesJToW,
  timesWToJ,
  onClose,
}: {
  policy: CostPolicyPrincipalRes | null;
  timesJToW: string[];
  timesWToJ: string[];
  onClose: () => void;
}) {
  const t = useTranslations('admin.costs.policies');
  const tb = useTranslations('busy');
  const router = useRouter();
  const uid = useId();
  const [draft, setDraft] = useState<CostPolicyDraft>(() => seedPolicy(policy));
  const [errors, setErrors] = useState<CostPolicyErrorKey[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<CostPolicyDraft>) => setDraft(d => ({ ...d, ...patch }));

  // departure-time options follow the direction matcher; schedule slots first,
  // half-hours when zinc has none; a saved time stays selectable
  const timeOptions = useMemo(() => {
    const dir = draft.matchers.useDirection ? draft.matchers.direction : undefined;
    const base =
      dir === 'JToW' ? timesJToW : dir === 'WToJ' ? timesWToJ : [...new Set([...timesJToW, ...timesWToJ])].sort();
    return withValue(base.length > 0 ? base : HALF_HOURS, policy?.matchTime);
  }, [draft.matchers.useDirection, draft.matchers.direction, timesJToW, timesWToJ, policy?.matchTime]);

  const ownErrors = errors.filter(e => e in OWN);
  const matcherErrors = errors.filter(e => !(e in OWN)) as MatcherErrorKey[];

  async function submit() {
    if (busy) return;
    const v = validatePolicy(draft);
    setErrors(v.errors);
    if (v.errors.length > 0) return;
    setBusy(true);
    const req = buildPolicyReq(draft);
    const api = browserApi();
    const r = await callApi(
      () => (policy == null ? api.vCostPoliciesCreate('1', req) : api.vCostPoliciesUpdate(policy.id, '1', req)),
      t('saveError'),
    );
    setBusy(false);
    if (r.ok) {
      toast.success(t('saveSuccess'));
      onClose();
      router.refresh();
    } else {
      toast.error(problemMessage(r.problem));
    }
  }

  const toggleItem = 'h-11 min-w-12 px-3 md:h-9';
  return (
    <form
      className="flex flex-col gap-5"
      noValidate
      onSubmit={e => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${uid}-name`}>{t('nameLabel')}</Label>
        <Input
          id={`${uid}-name`}
          data-testid="policy-name"
          className="h-11 md:h-10"
          value={draft.name}
          onChange={e => set({ name: e.target.value })}
          placeholder={t('namePlaceholder')}
          aria-invalid={errors.includes('nameRequired')}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${uid}-amount`}>{t('adjustmentLabel')}</Label>
        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            type="single"
            variant="outline"
            value={draft.sign}
            onValueChange={v => v && set({ sign: v as '+' | '-' })}
            aria-label={t('adjustmentLabel')}
          >
            <ToggleGroupItem value="+" className={toggleItem} aria-label={t('surcharge')} data-testid="sign-plus">
              +
            </ToggleGroupItem>
            <ToggleGroupItem value="-" className={toggleItem} aria-label={t('discount')} data-testid="sign-minus">
              −
            </ToggleGroupItem>
          </ToggleGroup>
          <Input
            id={`${uid}-amount`}
            data-testid="policy-amount"
            className="tabular h-11 w-28 md:h-10"
            inputMode="decimal"
            value={draft.amount}
            onChange={e => set({ amount: e.target.value })}
            placeholder={t('amountPlaceholder')}
            aria-invalid={errors.includes('amountInvalid') || errors.includes('percentRange')}
          />
          <ToggleGroup
            type="single"
            variant="outline"
            value={draft.kind}
            onValueChange={v => v && set({ kind: v as 'flat' | 'percent' })}
            aria-label={t('adjustmentLabel')}
          >
            <ToggleGroupItem value="flat" className={toggleItem} aria-label={t('flat')} data-testid="kind-flat">
              S$
            </ToggleGroupItem>
            <ToggleGroupItem
              value="percent"
              className={toggleItem}
              aria-label={t('percent')}
              data-testid="kind-percent"
            >
              %
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <p className="text-muted-foreground text-sm">{draft.sign === '-' ? t('discountHint') : t('surchargeHint')}</p>
      </div>

      <SlotMatchersFields
        draft={draft.matchers}
        onChange={matchers => set({ matchers })}
        errors={matcherErrors}
        leadMode="under"
        timeOptions={timeOptions}
      />

      <div className="flex min-h-11 items-center gap-3">
        <Switch
          id={`${uid}-enabled`}
          checked={draft.enabled}
          onCheckedChange={v => set({ enabled: v })}
          data-testid="policy-enabled"
        />
        <Label htmlFor={`${uid}-enabled`}>{t('enabledLabel')}</Label>
      </div>

      {ownErrors.length > 0 ? (
        <ul className="flex flex-col gap-1" role="alert">
          {ownErrors.map(k => (
            <li key={k} className="text-destructive text-sm">
              {t(`errors.${k}`)}
            </li>
          ))}
        </ul>
      ) : null}

      <DialogFooter className="bg-background sticky -bottom-6 z-10 -mx-6 -mb-6 border-t px-6 py-4">
        <Button
          type="submit"
          data-testid="policy-save"
          className="h-11 w-full sm:h-10 sm:w-auto"
          loading={busy}
          loadingLabel={tb('saving')}
        >
          {t('save')}
        </Button>
      </DialogFooter>
    </form>
  );
}

const OWN = { nameRequired: 1, amountInvalid: 1, percentRange: 1 } as const;
