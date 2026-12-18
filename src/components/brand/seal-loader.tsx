import { BrandLoader } from '@/components/brand/brand-loader';
import { Mascot } from '@/components/brand/mascot';
import { LOADING_BOUNDARY_ATTR } from '@/lib/loading';

/**
 * Full-page loading state: one large, centred seal keeping watch and one short message
 * (BunnyBooker's loader pattern, with our seal), in place of the page. Like LoadingSeal the ~300ms debounce is CSS only
 * (`.loading-seal-delayed`), so a fast navigation never flashes it and a hard load shows it without hydration; the
 * status words are in the DOM from the first paint.
 */
export function SealLoader({ label }: { label: string }) {
  return (
    <div
      {...{ [LOADING_BOUNDARY_ATTR]: '' }}
      data-testid="seal-loader"
      className="mx-auto flex max-w-md flex-col items-center gap-5 px-4 py-16 text-center md:py-24"
    >
      <div aria-hidden="true" className="loading-seal-delayed flex flex-col items-center gap-5">
        <Mascot mood="loading" priority className="w-40 md:w-52" sizes="208px" />
        <p className="text-muted-foreground inline-flex items-center gap-2 text-sm font-semibold">
          <BrandLoader className="text-ink size-5" />
          {label}
        </p>
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {label}
      </p>
    </div>
  );
}
