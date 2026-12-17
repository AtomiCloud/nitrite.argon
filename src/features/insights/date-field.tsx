'use client';
import { useId } from 'react';
import { DatePicker } from '@/components/ui/date-picker';
import { parseZincDay } from '@/lib/time/date-picker';
import { toZincDate } from '@/lib/time/singapore';
import { cn } from '@/lib/utils';

/**
 * Labelled shared DatePicker for the insights filters, which keep their dates as zinc
 * wire strings (dd-MM-yyyy). `min` / `max` are wire strings too (inclusive).
 */
export function DateField({
  label,
  value,
  onChange,
  min,
  max,
  className,
}: {
  label: string;
  value: string;
  onChange: (wire: string) => void;
  min?: string;
  max?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <label id={`${id}-label`} htmlFor={id} className="text-muted-foreground text-xs font-medium">
        {label}
      </label>
      <DatePicker
        id={id}
        labelId={`${id}-label`}
        value={parseZincDay(value)}
        min={parseZincDay(min)}
        max={parseZincDay(max)}
        placeholder={label}
        onChange={d => d && onChange(toZincDate(d))}
      />
    </div>
  );
}
