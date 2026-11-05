import React, { lazy, ComponentType } from 'react';

/**
 * Checks if the current visitor is an automated search engine crawler, bot, or headless scraper.
 */
export function isBotOrCrawler(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = (navigator.userAgent || '').toLowerCase();
  return (
    ua.includes('bingbot') ||
    ua.includes('googlebot') ||
    ua.includes('baiduspider') ||
    ua.includes('yandex') ||
    ua.includes('duckduckbot') ||
    ua.includes('slurp') ||
    ua.includes('crawler') ||
    ua.includes('spider') ||
    ua.includes('bot') ||
    ua.includes('lighthouse') ||
    ua.includes('headlesschrome')
  );
}

/**
 * Checks if an error is a dynamic import or code-splitting chunk loading failure.
 * Typical triggers:
 * - A new production deployment generated new chunk hashes, so old chunk URLs return 404.
 * - Headless crawlers (e.g. Bingbot WRS) aborting in-flight subresource requests on render timeout.
 * - Flaky mobile network or offline disconnection.
 */
export function isChunkLoadError(error: any): boolean {
  if (!error) return false;
  const message = (typeof error === 'string' ? error : error?.message || error?.name || '').toLowerCase();
  return (
    message.includes('failed to fetch dynamically imported module') ||
    message.includes('loading chunk') ||
    message.includes('error loading dynamically imported module') ||
    message.includes('import call failed') ||
    message.includes('unable to preload')
  );
}

/**
 * Resilient lazy loader for code-split components:
 * 1. For crawlers/bots: returns an inert placeholder if module load is aborted or times out,
 *    so pre-rendered SSG SEO content remains intact without raising false alarm crash telemetry.
 * 2. Retries failed dynamic imports up to 2 times with exponential backoff for transient network drops.
 * 3. If retries fail and a stale chunk / new deployment is detected, automatically reloads the page
 *    once to sync the client with the latest production deployment bundle.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  componentName: string = 'component'
): React.LazyExoticComponent<T> {
  return lazy(async (): Promise<{ default: T }> => {
    // If visitor is an automated crawler, do not crash if crawler aborts subresource download
    if (isBotOrCrawler()) {
      try {
        const mod = await factory();
        return mod;
      } catch {
        return {
          default: (() => null) as unknown as T,
        };
      }
    }

    const reloadKey = `chunk_reload_${componentName}`;
    const hasReloaded = typeof window !== 'undefined' ? sessionStorage.getItem(reloadKey) : null;

    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts) {
      try {
        const module = await factory();
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem(reloadKey);
        }
        return module;
      } catch (err: any) {
        attempts++;
        if (isChunkLoadError(err)) {
          // If we haven't exhausted in-memory retries, wait and retry
          if (attempts < maxAttempts) {
            await new Promise((resolve) => setTimeout(resolve, attempts * 400));
            continue;
          }

          // If all in-memory retries failed and page hasn't been reloaded yet in this session
          if (!hasReloaded && typeof window !== 'undefined') {
            sessionStorage.setItem(reloadKey, 'true');
            window.location.reload();
            return new Promise(() => {}); // Hold suspense while reloading
          }
        }

        // Throw error to boundary if retry budget is exhausted
        throw err;
      }
    }

    throw new Error(`Failed to load ${componentName} after ${maxAttempts} attempts`);
  });
}
