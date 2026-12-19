'use client';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useFormat } from '@/hooks/use-format';
import { browserApi } from '@/lib/api/browser';
import type { PrioritySettingsRes } from '@/lib/api/core/data-contracts';
import { callApi, problemMessage } from '@/lib/api/problem';
import { HALF_HOURS } from '../shared/times';
import { PriorityTargetEditor } from './priority-target-editor';
import { buildPolicies, emptyPolicyDraft, parsePolicies, policiesValid, type PolicyDraft } from './priority-policies';

interface Row {
  id: number;
  draft: PolicyDraft;
}

/**
 * THE priority queue admin: one ordered rule list. Rules run top to bottom,
 * the first match decides, no match = deny. The draft is seeded ONCE from
 * props; the parent remounts this component (key) after router.refresh().
 */
export function PrioritySection({ settings }: { settings: PrioritySettingsRes }) {
  const t = useTranslations('admin.costs.priority');
  const tp = useTranslations('admin.costs.priority.policies');
  const tx = useTranslations('adminOps.costs');
  const tb = useTranslations('busy');
  const f = useFormat();
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => parsePolicies(settings.policies).map((draft, id) => ({ id, draft })));
  const [saving, setSaving] = useState(false);
  const ok = policiesValid(rows.map(r => r.draft));

  const patch = (id: number, p: Partial<PolicyDraft>) =>
    setRows(rs => rs.map(r => (r.id === id ? { ...r, draft: { ...r.draft, ...p } } : r)));
  const move = (i: number, delta: number) => () =>
    setRows(rs => {
      const j = i + delta;
      if (j < 0 || j >= rs.length) return rs;
      const next = [...rs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const remove = (id: number) => () => setRows(rs => rs.filter(r => r.id !== id));
  const add = () => setRows(rs => [...rs, { id: Math.max(-1, ...rs.map(r => r.id)) + 1, draft: emptyPolicyDraft() }]);

  async function save() {
    if (!ok || saving) return;
    setSaving(true);
    const r = await callApi(
      () => browserApi().vBookingPrioritySettingsCreate('1', { policies: buildPolicies(rows.map(x => x.draft)) }),
      t('saveError'),
    );
    setSaving(false);
    if (r.ok) {
      toast.success(t('saveSuccess'));
      router.refresh();
    } else {
      toast.error(problemMessage(r.problem));
    }
  }

  const windowOptions = (current: string) =>
    current === '' || HALF_HOURS.includes(current) ? HALF_HOURS : [current, ...HALF_HOURS];
  const timeSelect = (id: number, key: 'winStart' | 'winEnd', value: string, label: string) => (
    <Select value={value} onValueChange={v => patch(id, { [key]: v })}>
      <SelectTrigger className="min-h-11 w-36 md:min-h-10" aria-label={label}>
        <SelectValue placeholder={tp('anyTime')} />
      </SelectTrigger>
      <SelectContent className="max-h-64">
        {windowOptions(value).map(x => (
          <SelectItem key={x} value={x}>
            {f.clock(x)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  const small = 'text-muted-foreground text-xs';
  const item = 'h-11 min-w-16 px-3 text-xs md:h-9';

  return (
    <Card data-testid="priority-section">
      <CardHeader>
        <CardTitle>{t('title')}</CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {rows.length === 0 ? <p className="text-muted-foreground text-sm">{tp('empty')}</p> : null}

        {rows.map(({ id, draft: d }, i) => (
          <section
            key={id}
            aria-label={tx('ruleN', { n: i + 1, total: rows.length })}
            data-testid="priority-rule"
            className="flex flex-col gap-4 rounded-2xl border p-3 sm:p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-muted tabular flex size-8 items-center justify-center rounded-full text-xs font-medium">
                {i + 1}
              </span>
              <Input
                className="h-11 min-w-0 flex-1 basis-48 md:h-10"
                value={d.name}
                onChange={e => patch(id, { name: e.target.value })}
                placeholder={tp('namePlaceholder')}
                aria-label={tp('name')}
                aria-invalid={d.name.trim() === ''}
                data-testid="rule-name"
              />
              <ToggleGroup
                type="single"
                variant="outline"
                value={d.allow ? 'allow' : 'deny'}
                onValueChange={v => v && patch(id, { allow: v === 'allow' })}
                aria-label={tp('allow')}
              >
                <ToggleGroupItem value="allow" className={item} data-testid="rule-allow">
                  {tp('allow')}
                </ToggleGroupItem>
                <ToggleGroupItem value="deny" className={item} data-testid="rule-deny">
                  {tp('deny')}
                </ToggleGroupItem>
              </ToggleGroup>
              <div className="ml-auto flex items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 md:size-10"
                  disabled={i === 0}
                  aria-label={tp('moveUp')}
                  onClick={move(i, -1)}
                  data-testid="rule-up"
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11 md:size-10"
                  disabled={i === rows.length - 1}
                  aria-label={tp('moveDown')}
                  onClick={move(i, 1)}
                  data-testid="rule-down"
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="text-destructive size-11 md:size-10"
                  aria-label={tp('remove')}
                  onClick={remove(id)}
                  data-testid="rule-remove"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </div>

            <PriorityTargetEditor
              label={tp('targetLabel')}
              hint={tp('targetHint')}
              draft={d.target}
              onChange={target => patch(id, { target })}
            />

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">{tp('whenLabel')}</span>
              <div className="flex flex-wrap items-center gap-2">
                {timeSelect(id, 'winStart', d.winStart, tx('windowFrom'))}
                <span className="text-muted-foreground" aria-hidden="true">
                  →
                </span>
                {timeSelect(id, 'winEnd', d.winEnd, tx('windowTo'))}
                {d.winStart !== '' || d.winEnd !== '' ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-11 px-3 text-xs md:h-8"
                    onClick={() => patch(id, { winStart: '', winEnd: '' })}
                  >
                    {tx('clearWindow')}
                  </Button>
                ) : null}
              </div>
              <div className="flex flex-wrap items-end gap-6">
                <label className="flex flex-col gap-1">
                  <span className={small}>{tp('minHours')}</span>
                  <Input
                    className="tabular h-11 w-28 md:h-10"
                    inputMode="decimal"
                    value={d.minHours}
                    placeholder="∞"
                    onChange={e => patch(id, { minHours: e.target.value })}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className={small}>{tp('maxHours')}</span>
                  <Input
                    className="tabular h-11 w-28 md:h-10"
                    inputMode="decimal"
                    value={d.maxHours}
                    placeholder="∞"
                    onChange={e => patch(id, { maxHours: e.target.value })}
                  />
                </label>
              </div>
              <p className={`${small} max-w-prose`}>{tp('hoursHint')}</p>
            </div>

            {d.allow ? (
              <div className="flex flex-wrap items-start gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className={small}>{tp('fee')}</span>
                  {/* the hint drops under the box when a 320px phone has no room beside it */}
                  <div className="flex flex-wrap items-center gap-2">
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      value={d.feeKind}
                      onValueChange={v => v && patch(id, { feeKind: v === 'Percent' ? 'Percent' : 'Flat' })}
                      aria-label={tp('fee')}
                    >
                      <ToggleGroupItem value="Flat" className={item}>
                        {tp('feeFlat')}
                      </ToggleGroupItem>
                      <ToggleGroupItem value="Percent" className={item}>
                        {tp('feePercent')}
                      </ToggleGroupItem>
                    </ToggleGroup>
                    <Input
                      className="tabular h-11 w-24 md:h-10"
                      inputMode="decimal"
                      value={d.feeValue}
                      onChange={e => patch(id, { feeValue: e.target.value })}
                      aria-label={tx('feeValueLabel')}
                      data-testid="rule-fee"
                    />
                    <span className={small}>{d.feeKind === 'Percent' ? tp('feePercentHint') : 'SGD'}</span>
                  </div>
                  <p className={small}>{tp('feeFreeHint')}</p>
                </div>
                <label className="flex flex-col gap-1">
                  <span className={small}>{tp('slotCap')}</span>
                  <Input
                    className="tabular h-11 w-32 md:h-10"
                    inputMode="numeric"
                    value={d.slotCap}
                    placeholder={tp('slotCapUnlimited')}
                    onChange={e => patch(id, { slotCap: e.target.value })}
                    data-testid="rule-cap"
                  />
                </label>
              </div>
            ) : null}
          </section>
        ))}

        {!ok ? (
          <p role="alert" className="text-destructive text-sm">
            {tp('invalid')}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" className="h-11 md:h-9" onClick={add} data-testid="rule-add">
            <Plus aria-hidden="true" />
            {tp('add')}
          </Button>
          <Button
            type="button"
            className="h-11 md:h-9"
            onClick={() => void save()}
            disabled={!ok}
            loading={saving}
            loadingLabel={tb('saving')}
            data-testid="priority-save"
          >
            {t('save')}
          </Button>
        </div>
        <p className={small}>{tp('hint')}</p>
      </CardContent>
    </Card>
  );
}
