'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Slot } from 'radix-ui';

/*
 * Chunky buttons with a solid "3D" bottom edge that presses in (Duolingo ref).
 * Solid variants sit on a darker shade of themselves; quiet variants
 * (ghost/link) stay flat so dense admin rows don't shout.
 *
 * Disabled is a SOLID grey fill with grey text for every filled variant (Wealthfront ref), never a faded
 * copy of the live button. A loading button keeps its colour (it is busy, not unavailable).
 * Focus is a 2px ink outline 2px off the edge, so it shows on navy and coral alike (Airbnb ref).
 */
const solidDisabled =
  'disabled:not-data-[loading=true]:border-transparent disabled:not-data-[loading=true]:bg-muted disabled:not-data-[loading=true]:text-muted-foreground disabled:shadow-none disabled:translate-y-0';

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-[transform,box-shadow,background-color,color] duration-150 outline-hidden select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none aria-invalid:ring-4 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: `bg-primary text-primary-foreground shadow-[0_3px_0_0_var(--primary-deep)] hover:-translate-y-px hover:shadow-[0_4px_0_0_var(--primary-deep)] active:translate-y-[3px] active:shadow-[0_0_0_0_var(--primary-deep)] ${solidDisabled}`,
        catch: `bg-catch text-catch-foreground shadow-[0_3px_0_0_var(--catch-deep)] hover:-translate-y-px hover:shadow-[0_4px_0_0_var(--catch-deep)] active:translate-y-[3px] active:shadow-[0_0_0_0_var(--catch-deep)] ${solidDisabled}`,
        destructive: `bg-destructive text-white shadow-[0_3px_0_0_color-mix(in_oklab,var(--destructive)_60%,black)] hover:-translate-y-px active:translate-y-[3px] active:shadow-none ${solidDisabled}`,
        outline: `border-2 border-input bg-card text-foreground shadow-field hover:-translate-y-px hover:border-ink/40 hover:shadow-[0_3px_0_0_var(--input)] active:translate-y-[2px] active:shadow-none ${solidDisabled}`,
        secondary: `bg-secondary text-secondary-foreground shadow-[0_2px_0_0_var(--border)] hover:bg-primary-soft hover:text-primary-soft-foreground active:translate-y-[2px] active:shadow-none ${solidDisabled}`,
        ghost: 'hover:bg-secondary hover:text-foreground disabled:text-muted-foreground disabled:hover:bg-transparent',
        link: 'text-primary underline decoration-2 underline-offset-4 decoration-primary/30 hover:decoration-primary disabled:text-muted-foreground disabled:no-underline',
      },
      size: {
        default: 'h-11 px-5 has-[>svg]:px-4',
        xs: "h-7 gap-1 rounded-lg px-2.5 text-xs has-[>svg]:px-2 [&_svg:not([class*='size-'])]:size-3",
        // 44px on phones (a real action under a thumb), the compact 36px from md up
        sm: 'h-11 gap-1.5 rounded-lg px-3.5 has-[>svg]:px-3 md:h-9',
        lg: 'h-13 rounded-2xl px-7 text-base has-[>svg]:px-6',
        icon: 'size-11',
        'icon-xs': "size-7 rounded-lg [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-11 rounded-lg md:size-9',
        'icon-lg': 'size-12',
      },
    },
    // the big phone CTA sits on a 4px edge (Duolingo: 48px, 4px edge), not the 3px of smaller buttons
    compoundVariants: [
      {
        variant: 'default',
        size: 'lg',
        className:
          'shadow-[0_4px_0_0_var(--primary-deep)] hover:shadow-[0_5px_0_0_var(--primary-deep)] active:translate-y-[4px]',
      },
      {
        variant: 'catch',
        size: 'lg',
        className:
          'shadow-[0_4px_0_0_var(--catch-deep)] hover:shadow-[0_5px_0_0_var(--catch-deep)] active:translate-y-[4px]',
      },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /**
     * Busy: shows a spinner in place of the leading icon, keeps the button's width, sets `disabled` + `aria-busy`.
     * Ignored with `asChild` (a Slot takes exactly one child).
     */
    loading?: boolean;
  };

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  loading,
  disabled,
  ref,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  const busy = Boolean(loading) && !asChild;
  const own = React.useRef<HTMLButtonElement | null>(null);
  // The idle width is remembered, and held while busy (the icon is swapped and the label may change to
  // "Saving…"), so the button never jumps. Done on the DOM node: refs are not read while rendering.
  const idleWidth = React.useRef(0);
  React.useLayoutEffect(() => {
    const node = own.current;
    if (loading === undefined || !node) return;
    if (busy) node.style.minWidth = `${idleWidth.current}px`;
    else {
      node.style.minWidth = '';
      idleWidth.current = node.offsetWidth;
    }
  });
  const setRef = React.useCallback(
    (node: HTMLButtonElement | null) => {
      own.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  return (
    <Comp
      ref={setRef}
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-loading={busy ? 'true' : undefined}
      aria-busy={busy ? true : undefined}
      disabled={disabled || busy}
      className={cn(
        buttonVariants({ variant, size, className }),
        // the spinner replaces the leading icon; the label stays
        busy && '[&>svg:not([data-slot=button-spinner])]:hidden',
      )}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {busy ? <Loader2 data-slot="button-spinner" aria-hidden="true" className="animate-spin" /> : null}
          {children}
        </>
      )}
    </Comp>
  );
}

export { Button, buttonVariants };
