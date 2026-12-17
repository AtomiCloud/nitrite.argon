'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { CheckIcon } from 'lucide-react';
import { Checkbox as CheckboxPrimitive } from 'radix-ui';

/**
 * The control is a real 44px square target (the button), with a centred 20px box drawn inside it. `-mx-3` keeps
 * the layout width at 20px, so labels sit where they always did; vertically the target is the full 44px, so rows
 * of checkboxes do not share hit area. Callers should not put anything tappable inside that square.
 */
function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        'peer group/checkbox focus-visible:outline-ink -mx-3 grid size-11 shrink-0 place-content-center rounded-xl outline-none focus-visible:outline-2 focus-visible:outline-offset-0 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <span
        data-slot="checkbox-box"
        aria-hidden="true"
        className="border-input bg-card group-aria-invalid/checkbox:border-destructive group-aria-invalid/checkbox:ring-destructive/20 group-data-[state=checked]/checkbox:border-primary group-data-[state=checked]/checkbox:bg-primary group-data-[state=checked]/checkbox:text-primary-foreground grid size-5 place-content-center rounded-md border-2 transition-shadow group-aria-invalid/checkbox:ring-4"
      >
        <CheckboxPrimitive.Indicator data-slot="checkbox-indicator" className="grid place-content-center text-current">
          <CheckIcon className="size-4" />
        </CheckboxPrimitive.Indicator>
      </span>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
