import { CartLine, CartLineResult, SessionState, StoreConnector, StoreId } from '../core/models';
import { buildAddToCartScript, buildSessionScript, MESSAGE_PREFIX } from './page-scripts';
import { StoreSiteConfig } from './store-site-configs';

/**
 * The small slice of an embedded browser the connector needs.
 * Production uses CapacitorBrowserHost (below); tests use a fake.
 */
export interface BrowserHost {
  /** Opens a hidden webview at url; resolves with its id. */
  openHidden(url: string): Promise<string>;
  setUrl(id: string, url: string): Promise<void>;
  waitForLoad(id: string, timeoutMs: number): Promise<void>;
  execute(id: string, code: string): Promise<void>;
  /** Registers a listener for messages posted by injected scripts. Returns an unsubscribe fn. */
  onMessage(handler: (webviewId: string | undefined, detail: Record<string, unknown>) => void): Promise<() => void>;
  show(id: string): Promise<void>;
  close(id: string): Promise<void>;
}

/**
 * Fills a store cart by driving the store's own website inside a hidden in-app
 * browser where the user is already signed in. No passwords are ever handled.
 */
export class InAppBrowserConnector implements StoreConnector {
  readonly runsIn = ['app'] as const;
  readonly capabilities = {
    search: false, // POC: search comes later via the same mechanism
    addToCart: true,
    readCart: false, // POC: cart read-back is the next step after selectors are verified
    removeFromCart: false,
    importOrderHistory: false,
  };
  readonly storeId: StoreId;

  private webviewId?: string;
  private unsubscribe?: () => void;
  private pending = new Map<string, (detail: Record<string, unknown>) => void>();
  private seq = 0;

  constructor(
    private readonly cfg: StoreSiteConfig,
    private readonly host: BrowserHost,
  ) {
    this.storeId = cfg.storeId;
  }

  async open(): Promise<void> {
    this.unsubscribe = await this.host.onMessage((id, detail) => {
      if (id && this.webviewId && id !== this.webviewId) return;
      const type = String(detail['type'] ?? '');
      const requestId = String(detail['requestId'] ?? '');
      if (!type.startsWith(MESSAGE_PREFIX)) return;
      this.pending.get(requestId)?.(detail);
    });
    this.webviewId = await this.host.openHidden(this.cfg.homeUrl);
    await this.host.waitForLoad(this.webviewId, this.cfg.timeoutMs);
  }

  async checkSession(): Promise<SessionState> {
    const id = this.requireWebview();
    const requestId = this.nextRequestId();
    const reply = await this.request(requestId, () => this.host.execute(id, buildSessionScript(this.cfg, requestId)));
    const state = reply?.['state'];
    return state === 'signed-in' || state === 'signed-out' ? state : 'error';
  }

  /** Brings the store page forward so the user can sign in, then re-checks. */
  async promptSignIn(): Promise<void> {
    await this.host.show(this.requireWebview());
  }

  async addLine(line: CartLine): Promise<CartLineResult> {
    const id = this.requireWebview();
    await this.host.setUrl(id, this.cfg.productUrlTemplate.replace('{productId}', encodeURIComponent(line.productId)));
    await this.host.waitForLoad(id, this.cfg.timeoutMs);

    const requestId = this.nextRequestId();
    const reply = await this.request(requestId, () => this.host.execute(id, buildAddToCartScript(this.cfg, line, requestId)));
    await sleep(this.cfg.pacingMs);

    if (!reply) return { lineId: line.lineId, status: 'failed', message: 'Store page did not respond in time.' };
    const status = reply['status'];
    const message = typeof reply['message'] === 'string' ? reply['message'] : undefined;
    if (status === 'added' || status === 'out_of_stock' || status === 'needs_pick') {
      return { lineId: line.lineId, status, message };
    }
    return { lineId: line.lineId, status: 'failed', message: message ?? 'Unknown result.' };
  }

  async close(): Promise<void> {
    this.unsubscribe?.();
    this.pending.clear();
    if (this.webviewId) await this.host.close(this.webviewId);
    this.webviewId = undefined;
  }

  private request(requestId: string, send: () => Promise<void>): Promise<Record<string, unknown> | null> {
    // Allow the injected script its own timeout plus a margin.
    const timeoutMs = this.cfg.timeoutMs * 2 + 2000;
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        resolve(null);
      }, timeoutMs);
      this.pending.set(requestId, (detail) => {
        clearTimeout(timer);
        this.pending.delete(requestId);
        resolve(detail);
      });
      send().catch(() => {
        clearTimeout(timer);
        this.pending.delete(requestId);
        resolve(null);
      });
    });
  }

  private requireWebview(): string {
    if (!this.webviewId) throw new Error(`${this.storeId}: in-app browser not open`);
    return this.webviewId;
  }

  private nextRequestId(): string {
    this.seq += 1;
    return `${this.storeId}-${Date.now()}-${this.seq}`;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
