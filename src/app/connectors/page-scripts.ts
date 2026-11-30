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
  // The product's own title; used to pick the main add button rather than a recommendation's.
  const title = lower(document.querySelector('h1')?.textContent).trim().slice(0, 30);
  const labelOf = (b: HTMLElement) => lower(b.getAttribute('aria-label') || b.innerText);
  const findButton = (): HTMLElement | null => {
    const candidates = cfg.addButtonSelector
      ? Array.from(document.querySelectorAll<HTMLElement>(cfg.addButtonSelector))
      : Array.from(document.querySelectorAll<HTMLElement>('button, [role="button"]')).filter((b) =>
          cfg.addButtonTexts.some((x) => labelOf(b).includes(x.toLowerCase())),
        );
    const enabled = candidates.filter((b) => !(b as HTMLButtonElement).disabled);
    // Prefer the button whose label names this page's product.
    const forThisProduct = title ? enabled.find((b) => labelOf(b).includes(title)) : undefined;
    if (forThisProduct) return forThisProduct;
    // With an explicit selector the first match is the buy box; without one, refuse to guess.
    return cfg.addButtonSelector ? enabled[0] ?? null : null;
  };
  const cartCount = (): number | null => {
    if (!cfg.cartCountSelector) return null;
    const el = document.querySelector<HTMLElement>(cfg.cartCountSelector);
    const m = /(\d+)/.exec(el?.getAttribute('aria-label') || el?.innerText || '');
    return m ? Number(m[1]) : null;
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
    const before = cartCount();
    button.click();
    if (line.quantity > 1 && cfg.increaseQuantitySelector) {
      for (let i = 1; i < line.quantity; i++) {
        const plus = await waitFor(() => document.querySelector<HTMLElement>(cfg.increaseQuantitySelector!), 4000);
        plus?.click();
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    const confirmed = await waitFor(() => {
      const now = cartCount();
      if (before !== null && now !== null && now > before) return true;
      return pageHas(cfg.addedTexts);
    }, cfg.timeoutMs);
    post(confirmed ? { status: 'added' } : { status: 'failed', message: 'No confirmation that the item was added.' });
  })().catch((e) => post({ status: 'failed', message: String(e) }));
}

export function buildSessionScript(cfg: StoreSiteConfig, requestId: string): string {
  return `(${pageCheckSession.toString()})(${JSON.stringify(cfg)}, ${JSON.stringify(requestId)});`;
}

export function buildAddToCartScript(cfg: StoreSiteConfig, line: CartLine, requestId: string): string {
  return `(${pageAddToCart.toString()})(${JSON.stringify(cfg)}, ${JSON.stringify(line)}, ${JSON.stringify(requestId)});`;
}
