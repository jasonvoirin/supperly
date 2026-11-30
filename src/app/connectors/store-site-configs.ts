import { StoreId } from '../core/models';

/**
 * Per-store settings the in-app browser connector uses to drive a store's website.
 *
 * In production these are NOT bundled with the app: they are fetched from the
 * Supperly backend (versioned JSON) so a store site change can be fixed the same
 * day without an app or extension release.
 *
 * ⚠️ POC STATUS: every value below is a best guess and must be verified on a real
 * device against the live site. Text matching is used instead of CSS selectors
 * where possible because button text changes less often than class names.
 */
export interface StoreSiteConfig {
  storeId: StoreId;
  version: string;
  homeUrl: string;
  cartUrl: string;
  /** `{productId}` is replaced with the retailer's product id. */
  productUrlTemplate: string;
  /** Text shown in the header when nobody is signed in. Case-insensitive. */
  signedOutTexts: string[];
  /** Text of the add-to-cart button. Case-insensitive, substring match. */
  addButtonTexts: string[];
  /**
   * CSS selector for the main product's add button. Strongly preferred over text
   * matching: product pages also carry "Add to cart" buttons for recommendations.
   */
  addButtonSelector?: string;
  /** Header cart element whose label/text contains the item count; used to confirm an add. */
  cartCountSelector?: string;
  /** Text of the quantity "+" control, if the site uses one. */
  increaseQuantitySelector?: string;
  /** Text that means the item can't be added. */
  outOfStockTexts: string[];
  /** Text that confirms the add worked (toast, drawer, button state). */
  addedTexts: string[];
  /** Max wait for page elements, ms. */
  timeoutMs: number;
  /** Pause between items so traffic looks like a person shopping, ms. */
  pacingMs: number;
}

export const STORE_SITE_CONFIGS: Record<'walmart' | 'costco' | 'samsclub', StoreSiteConfig> = {
  walmart: {
    storeId: 'walmart',
    version: '0.1.0-poc',
    homeUrl: 'https://www.walmart.com/',
    cartUrl: 'https://www.walmart.com/cart',
    productUrlTemplate: 'https://www.walmart.com/ip/{productId}',
    signedOutTexts: ['sign in', 'sign in or create account'],
    addButtonTexts: ['add to cart'],
    // Verified on walmart.com 2026-11-30: main buy-box button and header cart badge.
    addButtonSelector: 'button[data-automation-id="atc"]',
    cartCountSelector: '[data-automation-id="cart-button-header"]',
    outOfStockTexts: ['out of stock', 'not available', 'unavailable'],
    addedTexts: ['added to cart', 'item added'],
    timeoutMs: 12000,
    pacingMs: 600,
  },
  costco: {
    storeId: 'costco',
    version: '0.1.0-poc',
    homeUrl: 'https://www.costco.com/',
    cartUrl: 'https://www.costco.com/CheckoutCartDisplayView',
    // TO VERIFY: Costco product pages are usually ".product.<itemNumber>.html".
    productUrlTemplate: 'https://www.costco.com/.product.{productId}.html',
    signedOutTexts: ['sign in / register', 'sign in'],
    addButtonTexts: ['add to cart'],
    outOfStockTexts: ['out of stock', 'not available'],
    addedTexts: ['added to cart', 'view cart'],
    timeoutMs: 12000,
    pacingMs: 700,
  },
  samsclub: {
    storeId: 'samsclub',
    version: '0.1.0-poc',
    homeUrl: 'https://www.samsclub.com/',
    cartUrl: 'https://www.samsclub.com/cart',
    // TO VERIFY: Sam's product URLs include a slug; the id alone may redirect.
    productUrlTemplate: 'https://www.samsclub.com/ip/{productId}',
    signedOutTexts: ['sign in', 'account sign in'],
    addButtonTexts: ['add to cart', 'ship this item', 'pick up'],
    outOfStockTexts: ['out of stock', 'not available'],
    addedTexts: ['added to cart', 'in your cart'],
    timeoutMs: 12000,
    pacingMs: 700,
  },
};
