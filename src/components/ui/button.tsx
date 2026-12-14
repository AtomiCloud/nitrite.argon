import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Slot } from 'radix-ui';

/*
 * Chunky buttons with a solid "3D" bottom edge that presses in (Duolingo ref).
 * Solid variants sit on a darker shade of themselves; quiet variants
 * (ghost/link) stay flat so dense admin rows don't shout.
 */
const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-[transform,box-shadow,background-color,color] duration-150 outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-60 data-[variant=default]:disabled:bg-muted data-[variant=default]:disabled:text-muted-foreground data-[variant=catch]:disabled:bg-muted data-[variant=catch]:disabled:text-muted-foreground data-[variant=destructive]:disabled:bg-muted data-[variant=destructive]:disabled:text-muted-foreground disabled:shadow-none disabled:translate-y-0 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[0_3px_0_0_var(--primary-deep)] hover:-translate-y-px hover:shadow-[0_4px_0_0_var(--primary-deep)] active:translate-y-[3px] active:shadow-[0_0_0_0_var(--primary-deep)]',
        catch:
          'bg-catch text-catch-foreground shadow-[0_3px_0_0_var(--catch-deep)] hover:-translate-y-px hover:shadow-[0_4px_0_0_var(--catch-deep)] active:translate-y-[3px] active:shadow-[0_0_0_0_var(--catch-deep)]',
        destructive:
          'bg-destructive text-white shadow-[0_3px_0_0_color-mix(in_oklab,var(--destructive)_60%,black)] hover:-translate-y-px active:translate-y-[3px] active:shadow-none focus-visible:ring-destructive/20',
        outline:
          'border-2 border-input bg-card text-foreground shadow-[0_2px_0_0_var(--input)] hover:-translate-y-px hover:border-ink/40 hover:shadow-[0_3px_0_0_var(--input)] active:translate-y-[2px] active:shadow-none',
        secondary:
          'bg-secondary text-secondary-foreground shadow-[0_2px_0_0_var(--border)] hover:bg-primary-soft hover:text-primary-soft-foreground active:translate-y-[2px] active:shadow-none',
        ghost: 'hover:bg-secondary hover:text-foreground',
        link: 'text-primary underline decoration-2 underline-offset-4 decoration-primary/30 hover:decoration-primary',
      },
      size: {
        default: 'h-11 px-5 has-[>svg]:px-4',
        xs: "h-7 gap-1 rounded-lg px-2.5 text-xs has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3",
        sm: 'h-9 gap-1.5 rounded-lg px-3.5 has-[>svg]:px-3',
        lg: 'h-13 rounded-2xl px-7 text-base has-[>svg]:px-6',
        icon: 'size-11',
        'icon-xs': "size-7 rounded-lg [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-9 rounded-lg',
        'icon-lg': 'size-12',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
