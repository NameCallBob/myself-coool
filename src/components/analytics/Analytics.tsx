'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { GA_ID } from '@/lib/analytics';

/**
 * Google Analytics 4, on the brand pages only.
 *
 * /tools promises that nothing leaves the browser once a page has loaded,
 * and scripts/verify.mjs holds the build to it. So:
 *
 *  - gtag is bootstrapped from this bundle rather than an inline snippet, so
 *    the per-page CSP hashes stay valid;
 *  - it is only ever loaded when the visit starts on a brand page — a visit
 *    that starts on /tools is served the strict CSP, which a soft navigation
 *    does not replace, so loading it later would only produce violations;
 *  - on any /tools route Google's documented kill switch,
 *    `window['ga-disable-<ID>']`, is set, which stops gtag sending anything,
 *    including after a client-side navigation from the home page.
 *
 * Page views are sent here on every route change, so the property's
 * "page changes based on browser history events" enhanced-measurement option
 * must be off, or every view is counted twice.
 */

const isTools = (path: string) => /^\/(?:[a-z]{2}(?:-[A-Z]{2})?\/)?tools(?:\/|$)/.test(path.replace(process.env.NEXT_PUBLIC_BASE_PATH ?? '', ''));

let loaded = false;
let startedOnTools: boolean | null = null;

function load() {
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag() {
    // gtag.js reads `arguments` objects off the queue, not arrays.
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { send_page_view: false });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
}

export function Analytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (!GA_ID) return;
    const tools = isTools(pathname);
    startedOnTools ??= tools;
    (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = tools;
    if (tools || startedOnTools) return;
    load();
    window.gtag?.('event', 'page_view', {
      page_path: pathname,
      page_location: window.location.href,
      page_title: document.title,
    });
  }, [pathname]);

  return null;
}
