import { routeHoldScript } from '@/lib/route-hold';

/**
 * Keeps a just-shown page placeholder up for its minimum (src/lib/route-hold.ts). Rendered last inside <main> as a
 * plain inline script, so it runs during the first parse: before any streamed fallback can show, and before hydration.
 */
export function RouteLoaderHold() {
  return <script id="route-hold" dangerouslySetInnerHTML={{ __html: routeHoldScript() }} />;
}
