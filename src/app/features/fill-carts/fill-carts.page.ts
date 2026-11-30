import { CurrencyPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import {
  IonBadge,
  IonButton,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonProgressBar,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  alertCircle,
  cartOutline,
  checkmarkCircle,
  closeCircle,
  ellipseOutline,
  logInOutline,
  removeCircleOutline,
  swapHorizontal,
} from 'ionicons/icons';
import { FillCartsService, FillMode } from '../../core/fill-carts.service';
import { STORES } from '../../core/demo-data';
import { StoreProgress, cartTotal, landedCount, settledCount } from '../../core/fill-progress';
import { LineStatus, StoreId, StoreStatus } from '../../core/models';
import { STORE_SITE_CONFIGS } from '../../connectors/store-site-configs';

const LINE_UI: Record<LineStatus, { icon: string; color: string; label: string }> = {
  waiting: { icon: 'ellipse-outline', color: 'medium', label: 'Waiting' },
  adding: { icon: '', color: 'primary', label: 'Adding…' },
  added: { icon: 'checkmark-circle', color: 'success', label: 'Added' },
  substituted: { icon: 'swap-horizontal', color: 'tertiary', label: 'Substituted' },
  out_of_stock: { icon: 'alert-circle', color: 'warning', label: 'Out of stock' },
  needs_pick: { icon: 'alert-circle', color: 'warning', label: 'Pick one' },
  skipped: { icon: 'remove-circle-outline', color: 'medium', label: 'Skipped' },
  failed: { icon: 'close-circle', color: 'danger', label: 'Failed' },
};

const STORE_LABEL: Record<StoreStatus, string> = {
  queued: 'Waiting',
  checking_session: 'Checking sign-in',
  signed_out: 'Sign in needed',
  filling: 'Filling cart',
  verifying: 'Checking cart',
  done: 'Ready',
  partial: 'Ready, needs a look',
  failed: 'Couldn’t fill',
};

@Component({
  selector: 'app-fill-carts',
  imports: [
    CurrencyPipe,
    IonBadge,
    IonButton,
    IonCard,
    IonCardContent,
    IonCardHeader,
    IonCardTitle,
    IonContent,
    IonFooter,
    IonHeader,
    IonIcon,
    IonItem,
    IonLabel,
    IonList,
    IonNote,
    IonProgressBar,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
  templateUrl: './fill-carts.page.html',
  styleUrl: './fill-carts.page.scss',
})
export class FillCartsPage {
  readonly fill = inject(FillCartsService);
  readonly mode = signal<FillMode>('demo');
  readonly lineUi = LINE_UI;
  readonly storeLabel = STORE_LABEL;
  readonly stores = STORES;

  readonly grandTotal = computed(() => this.fill.stores().reduce((sum, s) => sum + cartTotal(s), 0));
  readonly headline = computed(() => {
    const stores = this.fill.stores();
    if (!stores.length) return 'Your plan is approved. Ready to fill your carts?';
    if (this.fill.finished()) {
      const issues = this.fill.attention().length;
      return issues ? `Carts are ready. ${issues} item${issues > 1 ? 's' : ''} need a look.` : 'All carts are ready to review and pay.';
    }
    return 'Filling your carts…';
  });

  constructor() {
    addIcons({ alertCircle, cartOutline, checkmarkCircle, closeCircle, ellipseOutline, logInOutline, removeCircleOutline, swapHorizontal });
  }

  setMode(value: unknown): void {
    this.mode.set(value === 'live' ? 'live' : 'demo');
  }

  readonly error = signal<string | null>(null);
  readonly liveStores = ['walmart', 'costco', 'samsclub'] as const;

  start(): void {
    this.error.set(null);
    this.fill.start(this.mode()).catch((e: unknown) => this.error.set(e instanceof Error ? e.message : String(e)));
  }

  connect(storeId: StoreId): void {
    void this.fill.connectStore(storeId);
  }

  landed(s: StoreProgress) {
    return landedCount(s);
  }
  settled(s: StoreProgress) {
    return settledCount(s);
  }
  total(s: StoreProgress) {
    return cartTotal(s);
  }
  cartUrl(storeId: string): string | null {
    return STORE_SITE_CONFIGS[storeId as keyof typeof STORE_SITE_CONFIGS]?.cartUrl ?? null;
  }
}
