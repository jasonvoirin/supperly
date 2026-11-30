import { CartLine } from '../core/models';
import { StoreSiteConfig } from './store-site-configs';

/**
 * Scripts injected into a store's page inside the in-app browser.
 *
 * Each function is self-contained (no imports, no outer variables) because it is
 * serialised with Function.prototype.toString() and run inside the store page.
 * Results go back to the app with window.mobileApp.postMessage, which the
 * in-app browser plugin injects into every page.
 */

export const MESSAGE_PREFIX = 'supperly:';

declare global {
  interface Window {
    mobileApp?: { postMessage(msg: { detail: Record<string, unknown> }): void };
  }
}

/** Reports whether the shopper is signed in to the store. */
function pageCheckSession(cfg: StoreSiteConfig, requestId: string): void {
  const post = (detail: Record<string, unknown>) =>
    window.mobileApp?.postMessage({ detail: { type: 'supperly:session', requestId, ...detail } });
  try {
    const header = document.querySelector('header') ?? document.body;
    const text = (header.textContent ?? '').toLowerCase();
    const signedOut = cfg.signedOutTexts.some((t) => text.includes(t.toLowerCase()));
    post({ state: signedOut ? 'signed-out' : 'signed-in' });
  } catch (e) {
    post({ state: 'error', message: String(e) });
  }
}

/** Adds the current product page's item to the cart. */
function pageAddToCart(cfg: StoreSiteConfig, line: CartLine, requestId: string): void {
  const post = (detail: Record<string, unknown>) =>
    window.mobileApp?.postMessage({ detail: { type: 'supperly:addResult', requestId, lineId: line.lineId, ...detail } });
  const lower = (s: string | null | undefined) => (s ?? '').toLowerCase();
  const pageHas = (texts: string[]) => {
    const body = lower(document.body?.innerText);
    return texts.some((t) => body.includes(t.toLowerCase()));
  };
  const findButton = (): HTMLElement | null => {
    if (cfg.addButtonSelector) {
      return document.querySelector<HTMLElement>(cfg.addButtonSelector);
    }
    const buttons = Array.from(document.querySelectorAll<HTMLElement>('button, [role="button"]'));
    return (
      buttons.find((b) => {
        const t = lower(b.innerText || b.getAttribute('aria-label'));
        return cfg.addButtonTexts.some((x) => t.includes(x.toLowerCase())) && !(b as HTMLButtonElement).disabled;
      }) ?? null
    );
  };
  const waitFor = <T>(fn: () => T | null | false, timeoutMs: number): Promise<T | null> =>
    new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        const v = fn();
        if (v) return resolve(v);
        if (Date.now() - start > timeoutMs) return resolve(null);
        setTimeout(tick, 250);
      };
      tick();
    });

  (async () => {
    const button = await waitFor(findButton, cfg.timeoutMs);
    if (!button) {
      post({ status: pageHas(cfg.outOfStockTexts) ? 'out_of_stock' : 'failed', message: 'Add-to-cart button not found.' });
      return;
    }
    button.click();
    if (line.quantity > 1 && cfg.increaseQuantitySelector) {
      for (let i = 1; i < line.quantity; i++) {
        const plus = await waitFor(() => document.querySelector<HTMLElement>(cfg.increaseQuantitySelector!), 4000);
        plus?.click();
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    const confirmed = await waitFor(() => pageHas(cfg.addedTexts), cfg.timeoutMs);
    post(confirmed ? { status: 'added' } : { status: 'failed', message: 'No confirmation that the item was added.' });
  })().catch((e) => post({ status: 'failed', message: String(e) }));
}

export function buildSessionScript(cfg: StoreSiteConfig, requestId: string): string {
  return `(${pageCheckSession.toString()})(${JSON.stringify(cfg)}, ${JSON.stringify(requestId)});`;
}

export function buildAddToCartScript(cfg: StoreSiteConfig, line: CartLine, requestId: string): string {
  return `(${pageAddToCart.toString()})(${JSON.stringify(cfg)}, ${JSON.stringify(line)}, ${JSON.stringify(requestId)});`;
}
