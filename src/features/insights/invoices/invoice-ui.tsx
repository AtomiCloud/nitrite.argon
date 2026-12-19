'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button as BaseButton } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export function Section({
  title,
  description,
  children,
  id,
  actions,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  id?: string;
  actions?: ReactNode;
}) {
  return (
    <Card id={id} className="scroll-mt-24 rounded-2xl">
      <CardHeader className="flex flex-wrap items-start justify-between gap-4 sm:flex-row">
        <div className="space-y-2">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription className="max-w-3xl leading-relaxed">{description}</CardDescription>}
        </div>
        {actions}
      </CardHeader>
      <CardContent className="space-y-5">{children}</CardContent>
    </Card>
  );
}

export function Hint({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={text}
          className="text-muted-foreground inline-flex size-11 shrink-0 items-center justify-center rounded-full"
        >
          <Info className="size-3.5" />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-80">{text}</TooltipContent>
    </Tooltip>
  );
}

export function Field({
  id,
  label,
  value,
  onChange,
  hint,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  id: string;
  label: string;
  value: unknown;
  onChange: (value: string) => void;
  hint?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-1">
        <Label htmlFor={id}>{label}</Label>
        {hint && <Hint text={hint} />}
      </div>
      <Input
        id={id}
        className={cn('min-h-11', className)}
        value={String(value ?? '')}
        onChange={e => onChange(e.target.value)}
        {...props}
      />
    </div>
  );
}

export function Problems({ reasons }: { reasons: string[] }) {
  const t = useTranslations();
  return reasons.length ? (
    <ul className="text-destructive list-disc space-y-1 pl-5 text-sm" role="alert">
      {reasons.map(key => (
        <li key={key}>{t(key)}</li>
      ))}
    </ul>
  ) : null;
}

export function Kpis({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-5 lg:grid-cols-4">
      {items.map(([label, value]) => (
        // the figure scales with its card, so "SGD 1,000.00" fits half a 320px phone
        <div key={label} className="border-primary/25 @container min-w-0 border-l-2 pl-3">
          <dt className="text-muted-foreground text-xs">{label}</dt>
          <dd className="mt-1 text-[clamp(0.875rem,14cqi,1.125rem)] font-semibold tracking-tight tabular-nums">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Feature-local minimum hit area, including small document/dialog actions. */
export function Button({ className, ...props }: ComponentProps<typeof BaseButton>) {
  return <BaseButton className={cn('min-h-11 min-w-11', className)} {...props} />;
}

export const selectClass = 'border-input bg-card h-11 w-full rounded-xl border-2 px-3 text-sm';
