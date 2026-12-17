import { CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * THE inline form error: a red 13px line with a leading alert icon, 6px under its field (Wealthfront ref).
 * It stays readable when several show at once, and it is announced when it appears. Renders nothing without
 * children, so callers can pass `errors.name` straight in. Wire it with `fieldErrorProps`:
 *
 *   <Input {...fieldErrorProps('name-error', errors.name)} />
 *   <FieldError id="name-error">{errors.name}</FieldError>
 */
export function FieldError({
  id,
  children,
  className,
}: {
  /** the id the field's `aria-describedby` points at */
  id: string;
  children?: React.ReactNode;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      id={id}
      role="alert"
      data-slot="field-error"
      className={cn('text-destructive mt-1.5 flex items-start gap-1.5 text-[13px] leading-snug font-medium', className)}
    >
      <CircleAlert className="mt-px size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

/** `aria-invalid` + `aria-describedby` for a field whose error is shown by `<FieldError id={id}>`; nothing while it has none. */
export function fieldErrorProps(
  id: string,
  error: React.ReactNode,
): { 'aria-invalid'?: true; 'aria-describedby'?: string } {
  return error ? { 'aria-invalid': true, 'aria-describedby': id } : {};
}
