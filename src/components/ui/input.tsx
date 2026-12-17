import * as React from 'react';
import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'border-input selection:bg-primary selection:text-primary-foreground file:text-foreground placeholder:text-muted-foreground/80 bg-card shadow-field enabled:not-aria-invalid:hover:border-ink/40 h-(--field-h) w-full min-w-0 rounded-xl border-2 px-3.5 py-1 text-base transition-[color,box-shadow,border-color] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none md:text-sm',
        'focus-visible:border-primary focus-visible:ring-primary/15 focus-visible:shadow-[0_2px_0_0_var(--primary)] focus-visible:ring-4',
        'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:shadow-[0_2px_0_0_var(--destructive)]',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
