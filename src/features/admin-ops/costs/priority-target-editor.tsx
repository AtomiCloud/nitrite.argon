'use client';
import { FieldError } from '@/components/ui/field-error';
import { PlusCircle, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
  emptyTargetDraft,
  TARGET_MATCH_MODES,
  TARGET_MATCH_TYPES,
  type TargetDraft,
  type TargetMatchMode,
  type TargetMatchType,
} from './priority-targets';

/**
 * One All/Any/None-over-(Role|UserId) target editor. `draft == null` means
 * the rule has NO target (matches everyone); the switch flips between null
 * and an editable draft. The parent builds the wire shape with buildTarget.
 */
export function PriorityTargetEditor({
  label,
  hint,
  draft,
  onChange,
}: {
  label: string;
  hint: string;
  draft: TargetDraft | null;
  onChange: (next: TargetDraft | null) => void;
}) {
  const t = useTranslations('admin.costs.priority.targets');
  const uid = useId();

  const addMatch = () => {
    if (draft) onChange({ ...draft, matches: [...draft.matches, { matchType: 'Role', value: '' }] });
  };
  const removeMatch = (i: number) => () => {
    if (draft) onChange({ ...draft, matches: draft.matches.filter((_x, j) => j !== i) });
  };
  const setMode = (v: string) => {
    if (draft && v) onChange({ ...draft, matchMode: v as TargetMatchMode });
  };
  const setType = (i: number) => (v: string) => {
    if (draft && v)
      onChange({
        ...draft,
        matches: draft.matches.map((m, j) => (j === i ? { ...m, matchType: v as TargetMatchType } : m)),
      });
  };
  const setValue = (i: number, value: string) => {
    if (draft) onChange({ ...draft, matches: draft.matches.map((m, j) => (j === i ? { ...m, value } : m)) });
  };

  return (
    <div className="bg-muted/30 flex flex-col gap-3 rounded-xl border p-3" data-testid="target-editor">
      <div className="flex min-h-11 items-center gap-3">
        <Switch
          id={`${uid}-on`}
          checked={draft != null}
          onCheckedChange={next => onChange(next ? emptyTargetDraft() : null)}
          data-testid="target-switch"
        />
        <label htmlFor={`${uid}-on`} className="flex flex-col">
          <span className="text-sm font-medium">{label}</span>
          <span className="text-muted-foreground text-sm">{hint}</span>
        </label>
      </div>

      {draft != null ? (
        <>
          <div className="flex flex-col gap-1">
            <ToggleGroup
              type="single"
              variant="outline"
              className="flex-wrap justify-start"
              value={draft.matchMode}
              onValueChange={setMode}
              aria-label={label}
            >
              {TARGET_MATCH_MODES.map(m => (
                <ToggleGroupItem
                  key={m}
                  value={m}
                  className="h-11 min-w-20 px-3 text-xs md:h-9"
                  data-testid={`mode-${m}`}
                >
                  {t(`mode.${m}`)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <p className="text-muted-foreground text-xs">{t(`modeHelp.${draft.matchMode}`)}</p>
          </div>

          {draft.matchMode !== 'None' ? (
            <>
              {draft.matches.map((match, i) => (
                <div key={i} className="flex flex-col gap-1">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      value={match.matchType}
                      onValueChange={setType(i)}
                      aria-label={t(`type.${match.matchType}`)}
                    >
                      {TARGET_MATCH_TYPES.map(ty => (
                        <ToggleGroupItem key={ty} value={ty} className="h-11 min-w-20 px-3 text-xs md:h-9">
                          {t(`type.${ty}`)}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                    <div className="flex items-center gap-2 sm:flex-1">
                      <Input
                        className="h-11 w-full sm:max-w-72 md:h-10"
                        value={match.value}
                        onChange={e => setValue(i, e.target.value)}
                        placeholder={t(`valuePlaceholder.${match.matchType}`)}
                        aria-label={t(`type.${match.matchType}`)}
                        aria-invalid={match.value.trim() === ''}
                        aria-describedby={match.value.trim() === '' ? `${uid}-value-${i}-err` : undefined}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-destructive size-11 shrink-0 md:size-10"
                        aria-label={t('removeMatch')}
                        onClick={removeMatch(i)}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <FieldError id={`${uid}-value-${i}-err`}>
                    {match.value.trim() === '' ? t('valueRequired') : null}
                  </FieldError>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-11 self-start md:h-8"
                onClick={addMatch}
                data-testid="target-add-match"
              >
                <PlusCircle aria-hidden="true" />
                {t('addMatch')}
              </Button>
              {draft.matches.length === 0 ? (
                <p className="text-muted-foreground text-xs">{t(`emptyMatches.${draft.matchMode}`)}</p>
              ) : null}
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
