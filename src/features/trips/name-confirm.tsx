'use client';
import { useTranslations } from 'next-intl';
import { useId } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/**
 * "Type the passenger's name to proceed" guard used by every destructive
 * dialog (argon: exact, case-sensitive match of the full name).
 */
export function NameConfirm({
  name,
  value,
  onChange,
  hint,
  onEnter,
}: {
  name: string;
  value: string;
  onChange: (v: string) => void;
  hint: string;
  onEnter?: () => void;
}) {
  const tf = useTranslations('fields');
  const id = useId();
  const valid = value === name;
  // typing a correct prefix is progress, not an error; only flag text that cannot become the name
  const wrong = value !== '' && !name.startsWith(value);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="sr-only">
        {tf('name')}
      </Label>
      <Input
        id={id}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder={tf('name')}
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && valid) onEnter?.();
        }}
        aria-describedby={`${id}-hint`}
        className="h-11 text-base"
      />
      <p id={`${id}-hint`} className="text-destructive min-h-5 text-sm" aria-live="polite">
        {wrong ? hint : ''}
      </p>
    </div>
  );
}

export function NameChip({ children }: { children: React.ReactNode }) {
  return <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-sm font-semibold break-words">{children}</code>;
}
