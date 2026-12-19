import { cn } from '@/lib/utils';

// The compact portrait bobs on the same wave at button and section sizes.
// The adjacent text conveys progress, so this illustration is decorative.

const MID = 21; // the sea's rest line in the 24×24 box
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
      <image
        className="brand-loader-seal"
        href={section ? '/brand/logo-96.webp' : '/brand/logo-48.webp'}
        x="1"
        y="0"
        width="22"
        height="21"
      />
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
