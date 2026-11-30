import { BrowserHost, InAppBrowserConnector } from './inapp-browser-connector';
import { STORE_SITE_CONFIGS } from './store-site-configs';
import { CartLine } from '../core/models';

/** Fake browser: records navigation and answers injected scripts like a store page would. */
class FakeHost implements BrowserHost {
  urls: string[] = [];
  private handler?: (id: string | undefined, detail: Record<string, unknown>) => void;
  constructor(private readonly page: { signedIn: boolean; addStatus: string }) {}

  async openHidden(url: string) {
    this.urls.push(url);
    return 'wv-1';
  }
  async setUrl(_id: string, url: string) {
    this.urls.push(url);
  }
  async waitForLoad() {}
  async execute(id: string, code: string) {
    const requestId = /"([a-z]+-\d+-\d+)"\);$/.exec(code)?.[1];
    const detail = code.includes('supperly:session')
      ? { type: 'supperly:session', requestId, state: this.page.signedIn ? 'signed-in' : 'signed-out' }
      : { type: 'supperly:addResult', requestId, status: this.page.addStatus };
    setTimeout(() => this.handler?.(id, detail), 0);
  }
  async onMessage(h: (id: string | undefined, detail: Record<string, unknown>) => void) {
    this.handler = h;
    return () => (this.handler = undefined);
  }
  async show() {}
  async close() {}
}

const cfg = { ...STORE_SITE_CONFIGS.walmart, pacingMs: 0, timeoutMs: 200 };
const line: CartLine = {
  lineId: 'walmart-1',
  ingredientKey: 'cheese:cheddar',
  productId: '10452',
  name: 'Cheddar',
  quantity: 1,
  source: 'plan',
};

describe('InAppBrowserConnector', () => {
  it('opens the store hidden, checks the session and adds an item from its product page', async () => {
    const host = new FakeHost({ signedIn: true, addStatus: 'added' });
    const c = new InAppBrowserConnector(cfg, host);
    await c.open();
    expect(await c.checkSession()).toBe('signed-in');
    expect(await c.addLine(line)).toEqual({ lineId: 'walmart-1', status: 'added', message: undefined });
    expect(host.urls).toEqual(['https://www.walmart.com/', 'https://www.walmart.com/ip/10452']);
    await c.close();
  });

  it('reports signed-out shoppers', async () => {
    const c = new InAppBrowserConnector(cfg, new FakeHost({ signedIn: false, addStatus: 'added' }));
    await c.open();
    expect(await c.checkSession()).toBe('signed-out');
  });

  it('maps unknown page answers to failed', async () => {
    const c = new InAppBrowserConnector(cfg, new FakeHost({ signedIn: true, addStatus: 'weird' }));
    await c.open();
    const r = await c.addLine(line);
    expect(r.status).toBe('failed');
  });
});
