import { cn } from '@/lib/utils';

/*
 * The SnatcherSeal loader: the seal's coral ball bobbing on a rolling sea wave (the seal plays with it while it keeps
 * watch for your ticket). It replaces every generic spinning ring in the app. Nothing rotates.
 *
 * One drawing, two sizes:
 *  - `inline` (default): an icon-sized mark for buttons, toasts, pickers and status lines. It reads from 14px up:
 *    a 2px wave line and a ball with an ink ("sticker") edge, both in `currentColor`, so it fits navy, coral and cream
 *    surfaces alike. The caller sizes it (`size-4`, or a button's own icon size).
 *  - `section`: the bigger version for a list or section still loading, with a sky-blue sea and a highlight on the
 *    ball. `LoaderBlock` pairs it with its visible words.
 *
 * Motion lives in src/app/motion.css (`.brand-loader*`): the ball bobs with a small squash as it lands, the wave rolls
 * by one wavelength per beat. With `prefers-reduced-motion: reduce` it is a calm still pose (the ball resting on the
 * wave). Always `aria-hidden`: the busy words next to it (or an sr-only status) say what is happening.
 */

const MID = 17.5; // the sea's rest line in the 24×24 box
const LEN = 12; // one wavelength; the roll moves exactly this far so the loop is seamless

function wave(amp: number, phase = 0): string {
  let d = `M${-LEN + phase} ${MID}`;
  for (let i = 0; i < 8; i++) {
    const x = -LEN + phase + i * (LEN / 2);
    d += ` Q${x + LEN / 4} ${i % 2 ? MID + amp : MID - amp} ${x + LEN / 2} ${MID}`;
  }
  return d;
}

const LINE = wave(1.6);
const SEA = `${LINE} V24 H${-LEN} Z`;
const BACK = `${wave(1.2, LEN / 2)} V24 H${-LEN} Z`;

export function BrandLoader({
  size = 'inline',
  className,
  ...rest
}: { size?: 'inline' | 'section'; className?: string } & Omit<React.ComponentProps<'svg'>, 'children'>) {
  const section = size === 'section';
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-brand-loader={size}
      className={cn('brand-loader overflow-hidden', className)}
      {...rest}
    >
      {section ? (
        <path className="brand-loader-sea brand-loader-sea-back" d={BACK} fill="var(--sky)" fillOpacity={0.25} />
      ) : null}
      <g className="brand-loader-ball">
        <circle
          cx="12"
          cy="11"
          r="4.25"
          fill="var(--loader-ball, var(--catch))"
          stroke="currentColor"
          strokeWidth={section ? 1.25 : 1.75}
        />
        {section ? (
          <path d="M9.6 9.4a2.9 2.9 0 0 1 2.3-1.75" stroke="var(--card)" strokeWidth="1.1" strokeLinecap="round" />
        ) : null}
      </g>
      <g className="brand-loader-sea">
        <path d={SEA} fill={section ? 'var(--sky)' : 'currentColor'} fillOpacity={section ? 0.45 : 0.2} />
        <path d={LINE} stroke="currentColor" strokeWidth={section ? 1.4 : 2} strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * A list or section that is still loading: the section-size loader over one short line of words. The words are the
 * status (`role=status`), so screen readers hear them; the drawing is decoration.
 */
export function LoaderBlock({ label, className }: { label: string; className?: string }) {
  return (
    <div
      role="status"
      data-testid="loader-block"
      className={cn('text-muted-foreground flex flex-col items-center gap-2 py-6 text-center', className)}
    >
      <BrandLoader size="section" className="text-ink size-12" />
      <p className="text-sm font-semibold">{label}</p>
    </div>
  );
}
