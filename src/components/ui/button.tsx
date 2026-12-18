import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Slot } from 'radix-ui';
import { BrandLoader } from '@/components/brand/brand-loader';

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
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-[transform,box-shadow,background-color,color] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink disabled:pointer-events-none aria-invalid:ring-4 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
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
     * Pass a boolean (even `false`) to make the button loading-capable: it renders its idle AND busy content
     * stacked in one grid cell, so the button is as wide as the wider of the two before anything is tapped and
     * never moves its neighbours. Busy shows the brand loader in place of the leading icon (a trailing icon stays), sets
     * `disabled` + `aria-busy`, and hides the idle content from assistive tech (and the other way round).
     * Ignored with `asChild` (a Slot takes exactly one child). Leave it undefined for a plain button.
     */
    loading?: boolean;
    /** What the busy state says instead of the label ("Saving…"). Defaults to the idle label. */
    loadingLabel?: React.ReactNode;
    /**
     * Busy normally disables the button. A full-page hop (log out) passes `false` once its double-press guard is over,
     * so it stays visibly busy but can retry a navigation the user stopped (see `useLeaving`).
     */
    busyDisables?: boolean;
  };

/**
 * The busy content: the loader takes the leading icon's place, so a first child that is an icon (an <svg> or a
 * component such as a lucide icon) is dropped; a trailing icon stays.
 */
function withoutLeadingIcon(children: React.ReactNode): React.ReactNode {
  const kids = React.Children.toArray(children);
  const first = kids[0];
  const isIcon = React.isValidElement(first) && (first.type === 'svg' || typeof first.type !== 'string');
  return isIcon ? kids.slice(1) : kids;
}

/** One of the two stacked states of a loading-capable button. */
const LAYER = 'col-start-1 row-start-1 inline-flex items-center justify-center gap-[inherit]';

/**
 * The idle and busy content of a loading-capable control, stacked in one grid cell so it is as wide as the wider of
 * the two and never moves its neighbours. Busy shows the brand loader in place of the leading icon. Used by `Button`
 * and by links drawn as buttons that leave the page (`PendingLink`: sign-in, the landing CTA).
 */
function BusyLayers({
  busy,
  loadingLabel,
  loaderClassName,
  children,
}: {
  busy: boolean;
  loadingLabel?: React.ReactNode;
  /** Size for the loader where no `[&_svg]:size-*` rule sizes it (a link with its own classes). */
  loaderClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-grid items-center justify-items-center gap-[inherit]">
      <span
        data-slot="button-idle"
        aria-hidden={busy || undefined}
        inert={busy}
        className={cn(LAYER, busy && 'invisible')}
      >
        {children}
      </span>
      <span
        data-slot="button-busy"
        aria-hidden={!busy || undefined}
        inert={!busy}
        className={cn(LAYER, !busy && 'invisible')}
      >
        <BrandLoader data-slot="button-spinner" className={loaderClassName} />
        {loadingLabel ?? withoutLeadingIcon(children)}
      </span>
    </span>
  );
}

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  loading,
  loadingLabel,
  busyDisables = true,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';
  const capable = loading !== undefined && !asChild;
  const busy = Boolean(loading) && !asChild;

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      data-loading={busy ? 'true' : undefined}
      aria-busy={busy ? true : undefined}
      disabled={disabled || (busy && busyDisables)}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    >
      {capable ? (
        <BusyLayers busy={busy} loadingLabel={loadingLabel}>
          {children}
        </BusyLayers>
      ) : (
        children
      )}
    </Comp>
  );
}

export { Button, BusyLayers, buttonVariants };
