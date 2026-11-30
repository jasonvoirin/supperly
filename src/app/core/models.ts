/**
 * Shared Supperly domain models.
 * These are deliberately framework-free so the same file can later be shared
 * with Cloud Functions and the Chrome extension.
 */

export type StoreId = 'walmart' | 'costco' | 'samsclub' | 'kroger' | 'mock';

export interface Store {
  id: StoreId;
  name: string;
  /** Brand colour used on the progress card. */
  color: string;
}

/** One product to put in a store cart. */
export interface CartLine {
  lineId: string;
  /** Normalised ingredient key from product memory, e.g. "pasta:penne". */
  ingredientKey: string;
  /** Retailer's own product id (Walmart item id, Costco item number, ...). */
  productId: string;
  name: string;
  brand?: string;
  size?: string;
  quantity: number;
  /** Last known unit price, used for the running cart total. */
  unitPrice?: number;
  source: 'plan' | 'manual' | 'recurring';
  recipeId?: string;
}

/** One job per store per approved plan. */
export interface CartJob {
  jobId: string;
  householdId: string;
  planWeekId: string;
  storeId: StoreId;
  lines: CartLine[];
  createdAt: string;
}

export type LineStatus =
  | 'waiting'
  | 'adding'
  | 'added'
  | 'substituted'
  | 'out_of_stock'
  | 'needs_pick'
  | 'skipped'
  | 'failed';

export type StoreStatus =
  | 'queued'
  | 'checking_session'
  | 'signed_out'
  | 'filling'
  | 'verifying'
  | 'done'
  | 'partial'
  | 'failed';

/** Result for a single line, reported by a connector. */
export interface CartLineResult {
  lineId: string;
  status: Extract<LineStatus, 'added' | 'substituted' | 'out_of_stock' | 'needs_pick' | 'failed'>;
  /** Present when status is 'substituted'. */
  substitute?: { productId: string; name: string; unitPrice?: number };
  message?: string;
}

/** Progress events stream to the UI (and later to Firestore). */
export type ProgressEvent =
  | { type: 'store'; storeId: StoreId; status: StoreStatus; message?: string }
  | { type: 'line'; storeId: StoreId; lineId: string; status: LineStatus; result?: CartLineResult };

export type SessionState = 'signed-in' | 'signed-out' | 'error';

/**
 * Every store integrates through this interface, whether it runs in the cloud
 * (official API), the Chrome extension, or the phone app's in-app browser.
 */
export interface StoreConnector {
  readonly storeId: StoreId;
  readonly runsIn: ReadonlyArray<'cloud' | 'extension' | 'app'>;
  readonly capabilities: {
    search: boolean;
    addToCart: boolean;
    readCart: boolean;
    removeFromCart: boolean;
    importOrderHistory: boolean;
  };
  /** Prepare (open hidden browser, refresh token, ...). Optional. */
  open?(): Promise<void>;
  checkSession(): Promise<SessionState>;
  /** Add one line; connectors may batch internally. */
  addLine(line: CartLine): Promise<CartLineResult>;
  /** Return product ids currently in the cart (when supported). */
  readCartProductIds?(): Promise<string[]>;
  /** Release resources (close hidden browser). Optional. */
  close?(): Promise<void>;
}
