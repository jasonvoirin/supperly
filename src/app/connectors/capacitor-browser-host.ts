import { InAppBrowser } from '@capgo/inappbrowser';
import { BrowserHost } from './inapp-browser-connector';

/**
 * BrowserHost backed by @capgo/inappbrowser (iOS WKWebView / Android WebView).
 * Store sign-ins persist in the app's webview cookie store, so the user signs in
 * to each store once inside Supperly and stays signed in.
 */
export class CapacitorBrowserHost implements BrowserHost {
  private loads = new Map<string, number>();
  private expected = new Map<string, number>();
  private loadListenerReady?: Promise<void>;

  private ensureLoadListener(): Promise<void> {
    this.loadListenerReady ??= InAppBrowser.addListener('browserPageLoaded', (e) => {
      if (!e.id) return;
      this.loads.set(e.id, (this.loads.get(e.id) ?? 0) + 1);
    }).then(() => undefined);
    return this.loadListenerReady;
  }

  async openHidden(url: string): Promise<string> {
    await this.ensureLoadListener();
    const { id } = await InAppBrowser.openWebView({
      url,
      isAnimated: false,
      preventDeeplink: true, // keep store links inside Supperly, not the store's own app
    });
    this.expected.set(id, 1);
    await InAppBrowser.hide({ id });
    return id;
  }

  async setUrl(id: string, url: string): Promise<void> {
    this.expected.set(id, (this.loads.get(id) ?? 0) + 1);
    await InAppBrowser.setUrl({ id, url });
  }

  waitForLoad(id: string, timeoutMs: number): Promise<void> {
    const target = this.expected.get(id) ?? 1;
    const start = Date.now();
    return new Promise((resolve, reject) => {
      const tick = () => {
        if ((this.loads.get(id) ?? 0) >= target) return resolve();
        if (Date.now() - start > timeoutMs) return reject(new Error('Page load timed out.'));
        setTimeout(tick, 150);
      };
      tick();
    });
  }

  async execute(id: string, code: string): Promise<void> {
    await InAppBrowser.executeScript({ id, code });
  }

  async onMessage(handler: (id: string | undefined, detail: Record<string, unknown>) => void): Promise<() => void> {
    const handle = await InAppBrowser.addListener('messageFromWebview', (e) => handler(e.id, e.detail ?? {}));
    return () => void handle.remove();
  }

  async show(id: string): Promise<void> {
    await InAppBrowser.show({ id });
  }

  async close(id: string): Promise<void> {
    await InAppBrowser.close({ id });
    this.loads.delete(id);
    this.expected.delete(id);
  }
}
