import { cn } from '@/lib/utils';

const W = 2880; // 8 half-waves of 360; the drift moves 50% (= 4 half-waves) so the loop is seamless
const H = 64;

function wavePath(amp: number) {
  const mid = H / 2;
  let d = `M0 ${mid}`;
  for (let i = 0; i < 8; i++) {
    d += ` Q${i * 360 + 180} ${i % 2 ? mid + amp : mid - amp} ${(i + 1) * 360} ${mid}`;
  }
  return `${d} V${H} H0 Z`;
}

/**
 * Wavy section edge (BunnyBooker's yellow waves, MANA's horizon line). Put it
 * as the first child of a section with the section's OWN colour as `fill`; it
 * sits on the section's top edge and bites into the section above. `flip`
 * puts it on the bottom edge instead. Drifts slowly unless reduced motion.
 */
export function Wave({
  fill,
  flip = false,
  amp = 14,
  speed = 'normal',
  reverse = false,
  back,
  className,
}: {
  /** CSS colour of the section this wave belongs to, e.g. "var(--block)" */
  fill: string;
  flip?: boolean;
  amp?: number;
  speed?: 'normal' | 'slow';
  reverse?: boolean;
  /** optional second, lighter wave behind for depth */
  back?: string;
  className?: string;
}) {
  const layer = (color: string, a: number, rev: boolean, slow: boolean, offset = 0) => (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="wave-drift absolute inset-y-0 left-0 h-full w-[200%]"
      data-speed={slow ? 'slow' : undefined}
      data-reverse={rev ? '' : undefined}
      style={offset ? { marginLeft: `-${offset}%` } : undefined}
    >
      <path d={wavePath(a)} fill={color} />
    </svg>
  );
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 h-10 overflow-hidden md:h-14',
        flip ? 'top-full rotate-180' : 'bottom-full',
        className,
      )}
    >
      {back ? layer(back, amp * 0.8, !reverse, true, 12) : null}
      {layer(fill, amp, reverse, speed === 'slow')}
    </div>
  );
}
