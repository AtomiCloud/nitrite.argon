import Script from 'next/script';

/** Fathom, only when NEXT_PUBLIC_FATHOM_SITE_ID is set (argon hardcoded a site id). */
export function Analytics() {
  const site = process.env.NEXT_PUBLIC_FATHOM_SITE_ID;
  if (!site) return null;
  return <Script src="https://cdn.usefathom.com/script.js" data-site={site} strategy="afterInteractive" />;
}
