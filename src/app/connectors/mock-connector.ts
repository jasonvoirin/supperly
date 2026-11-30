import { CartLine, CartLineResult, SessionState, StoreConnector, StoreId } from '../core/models';

export interface MockConnectorOptions {
  /** Milliseconds per added line, to simulate real store latency. */
  delayMs?: number;
  session?: SessionState;
}

/**
 * A fake store used in the browser (where there is no in-app browser) and in tests.
 * Outcome is driven by the product id so demos and tests are deterministic:
 *   ...-OOS  -> out of stock
 *   ...-SUB  -> substituted
 *   ...-PICK -> needs the user to pick
 *   anything else -> added
 */
export class MockConnector implements StoreConnector {
  readonly runsIn = ['app', 'extension', 'cloud'] as const;
  readonly capabilities = {
    search: false,
    addToCart: true,
    readCart: true,
    removeFromCart: false,
    importOrderHistory: false,
  };
  private readonly cart = new Set<string>();

  constructor(
    readonly storeId: StoreId,
    private readonly opts: MockConnectorOptions = {},
  ) {}

  async checkSession(): Promise<SessionState> {
    await sleep(this.opts.delayMs ?? 0);
    return this.opts.session ?? 'signed-in';
  }

  async addLine(line: CartLine): Promise<CartLineResult> {
    await sleep(this.opts.delayMs ?? 0);
    const id = line.productId;
    if (id.endsWith('-OOS')) {
      return { lineId: line.lineId, status: 'out_of_stock', message: 'Out of stock at this store.' };
    }
    if (id.endsWith('-PICK')) {
      return { lineId: line.lineId, status: 'needs_pick', message: 'Several matches; choose one.' };
    }
    if (id.endsWith('-SUB')) {
      const substitute = { productId: id.replace(/-SUB$/, '-ALT'), name: `${line.name} (similar)`, unitPrice: line.unitPrice };
      this.cart.add(substitute.productId);
      return { lineId: line.lineId, status: 'substituted', substitute };
    }
    this.cart.add(id);
    return { lineId: line.lineId, status: 'added' };
  }

  async readCartProductIds(): Promise<string[]> {
    return [...this.cart];
  }
}

function sleep(ms: number): Promise<void> {
  return ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve();
}
