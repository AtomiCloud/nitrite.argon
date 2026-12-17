import { Mascot } from '@/components/brand/mascot';

/**
 * Full-page loading state: one large, centred seal keeping watch and one short message
 * (BunnyBooker's loader pattern, with our seal). It fades in after a short delay, so a fast
 * navigation never flashes it.
 */
export function SealLoader({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="seal-loader mx-auto flex max-w-md flex-col items-center gap-5 px-4 py-16 text-center md:py-24"
    >
      <Mascot mood="loading" priority className="w-40 md:w-52" sizes="208px" />
      <p className="text-muted-foreground text-sm font-semibold">{label}</p>
    </div>
  );
}
