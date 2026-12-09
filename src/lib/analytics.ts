/**
 * The one door analytics events go through.
 *
 * A no-op unless gtag was loaded — which only happens on brand pages, in a
 * build that was given a measurement ID (see components/analytics/Analytics).
 * Callers never need to know whether tracking is on.
 */

type Gtag = (command: 'event' | 'config' | 'js', target: string | Date, params?: Record<string, unknown>) => void;

declare global {
  interface Window {
    gtag?: Gtag;
    dataLayer?: unknown[];
  }
}

export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? '';

export function track(name: string, params: Record<string, string | number> = {}) {
  if (typeof window === 'undefined' || !GA_ID || !window.gtag) return;
  if ((window as unknown as Record<string, unknown>)[`ga-disable-${GA_ID}`]) return;
  window.gtag('event', name, params);
}
