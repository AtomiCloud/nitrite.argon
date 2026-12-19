'use client';

import * as React from 'react';
import { type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { ToggleGroup as ToggleGroupPrimitive } from 'radix-ui';

import { toggleVariants } from '@/components/ui/toggle';

const ToggleGroupContext = React.createContext<
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
  }
>({
  size: 'default',
  variant: 'default',
  spacing: 0,
});

function ToggleGroup({
  className,
  variant,
  size,
  spacing = 0,
  children,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Root> &
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
  }) {
  return (
    <ToggleGroupPrimitive.Root
      data-slot="toggle-group"
      data-variant={variant}
      data-size={size}
      data-spacing={spacing}
      style={{ '--gap': spacing } as React.CSSProperties}
      className={cn(
        // a segmented control (spacing 0) is a pill TRACK holding a raised thumb (Timeleft ref)
        'group/toggle-group data-[spacing=0]:bg-secondary flex w-fit items-center gap-[--spacing(var(--gap))] rounded-md data-[spacing=0]:min-h-11 data-[spacing=0]:rounded-full',
        className,
      )}
      {...props}
    >
      <ToggleGroupContext.Provider value={{ variant, size, spacing }}>{children}</ToggleGroupContext.Provider>
    </ToggleGroupPrimitive.Root>
  );
}

function ToggleGroupItem({
  className,
  children,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof ToggleGroupPrimitive.Item> & VariantProps<typeof toggleVariants>) {
  const context = React.useContext(ToggleGroupContext);

  return (
    <ToggleGroupPrimitive.Item
      data-slot="toggle-group-item"
      data-variant={context.variant || variant}
      data-size={context.size || size}
      data-spacing={context.spacing}
      className={cn(
        toggleVariants({
          variant: context.variant || variant,
          size: context.size || size,
        }),
        'w-auto shrink-0 px-3 focus:z-10 focus-visible:z-10',
        // A segment is a full 44px target (the toggle's default size). The raised thumb is a ::before drawn 4px inside it,
        // so the visible pill stays inset in the track while the whole cell takes the tap.
        'data-[spacing=0]:text-foreground/60 data-[spacing=0]:relative data-[spacing=0]:isolate data-[spacing=0]:rounded-full data-[spacing=0]:border-0 data-[spacing=0]:bg-transparent data-[spacing=0]:shadow-none',
        'data-[spacing=0]:hover:text-foreground data-[spacing=0]:data-[state=on]:text-foreground data-[spacing=0]:hover:bg-transparent data-[spacing=0]:data-[state=on]:border-0 data-[spacing=0]:data-[state=on]:bg-transparent data-[spacing=0]:data-[state=on]:shadow-none',
        "data-[spacing=0]:before:absolute data-[spacing=0]:before:inset-1 data-[spacing=0]:before:-z-10 data-[spacing=0]:before:rounded-full data-[spacing=0]:before:border-2 data-[spacing=0]:before:border-transparent data-[spacing=0]:before:transition-[background-color,box-shadow] data-[spacing=0]:before:content-['']",
        'data-[spacing=0]:hover:before:bg-card/60 data-[spacing=0]:data-[state=on]:before:border-ink data-[spacing=0]:data-[state=on]:before:bg-card data-[spacing=0]:data-[state=on]:before:shadow-pop-sm',
        className,
      )}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Item>
  );
}

/**
 * Opt-in for a segment whose words vary by language (跟随系统, Sistem): it may shrink and wrap its words onto two centred
 * lines, so the words and the raised thumb always stay inside the track. Fixed-size segments (M / F) keep their size.
 */
export const SEGMENT_FITS = 'h-auto min-h-11 min-w-0 shrink px-2.5 py-2 text-center leading-tight whitespace-normal';

export { ToggleGroup, ToggleGroupItem };
