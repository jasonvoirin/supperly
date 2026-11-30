import { Injectable, computed, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { InAppBrowser } from '@capgo/inappbrowser';
import { liveTestJobs } from './live-test-items';
import { CapacitorBrowserHost } from '../connectors/capacitor-browser-host';
import { InAppBrowserConnector } from '../connectors/inapp-browser-connector';
import { MockConnector } from '../connectors/mock-connector';
import { STORE_SITE_CONFIGS } from '../connectors/store-site-configs';
import { CartFillEngine } from './cart-fill-engine';
import { demoJobs } from './demo-data';
import {
  StoreProgress,
  applyEvent,
  initialProgress,
  isFinished,
  needsAttention,
  overallFraction,
} from './fill-progress';
import { CartJob, StoreConnector, StoreId } from './models';

export type FillMode = 'demo' | 'live';

/** Holds the live state of a "Fill my carts" run for the progress screen. */
@Injectable({ providedIn: 'root' })
export class FillCartsService {
  readonly stores = signal<StoreProgress[]>([]);
  readonly running = signal(false);
  readonly fraction = computed(() => overallFraction(this.stores()));
  readonly finished = computed(() => isFinished(this.stores()));
  readonly attention = computed(() => needsAttention(this.stores()));

  /** Live mode needs the native in-app browser (iOS/Android build). */
  readonly liveAvailable = Capacitor.isNativePlatform();

  async start(mode: FillMode, jobs: CartJob[] = mode === 'live' ? liveTestJobs() : demoJobs()): Promise<void> {
    if (this.running()) return;
    if (!jobs.length) {
      this.stores.set([]);
      throw new Error('No live test items yet. Add real product ids in src/app/core/live-test-items.ts.');
    }
    this.stores.set(initialProgress(jobs));
    this.running.set(true);
    const engine = new CartFillEngine((storeId) => this.connectorFor(storeId, mode));
    try {
      await engine.run(jobs, (e) => this.stores.update((s) => applyEvent(s, e)));
    } finally {
      this.running.set(false);
    }
  }

  /**
   * Opens the store's website visibly inside the app so the user can sign in once.
   * The sign-in is kept in the app's webview cookie store and reused by the hidden
   * browser that fills the cart. Supperly never sees the password.
   */
  async connectStore(storeId: StoreId): Promise<void> {
    const cfg = STORE_SITE_CONFIGS[storeId as keyof typeof STORE_SITE_CONFIGS];
    if (!cfg || !this.liveAvailable) return;
    await InAppBrowser.openWebView({ url: cfg.homeUrl, preventDeeplink: true, title: `Sign in to ${cfg.storeId}` });
  }

  /** User accepts or skips a line that needs attention (out of stock / pick). */
  resolveLine(storeId: StoreId, lineId: string, action: 'skip' | 'keep-substitute'): void {
    this.stores.update((state) =>
      state.map((s) =>
        s.storeId !== storeId
          ? s
          : {
              ...s,
              lines: s.lines.map((l) =>
                l.line.lineId !== lineId ? l : { ...l, status: action === 'skip' ? 'skipped' : 'substituted' },
              ),
            },
      ),
    );
  }

  private connectorFor(storeId: StoreId, mode: FillMode): StoreConnector {
    if (mode === 'live' && this.liveAvailable && storeId in STORE_SITE_CONFIGS) {
      const cfg = STORE_SITE_CONFIGS[storeId as keyof typeof STORE_SITE_CONFIGS];
      return new InAppBrowserConnector(cfg, new CapacitorBrowserHost());
    }
    // Demo: realistic latency, slightly different per store so they finish at different times.
    const delay = { walmart: 520, costco: 680, samsclub: 600 }[storeId as 'walmart'] ?? 550;
    return new MockConnector(storeId, { delayMs: delay });
  }
}
