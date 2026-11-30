import { CartJob, CartLine, CartLineResult, LineStatus, ProgressEvent, StoreId, StoreStatus } from './models';

/** View model for the "Fill my carts" screen. Pure data so it is easy to test. */
export interface LineProgress {
  line: CartLine;
  status: LineStatus;
  result?: CartLineResult;
}

export interface StoreProgress {
  storeId: StoreId;
  status: StoreStatus;
  message?: string;
  lines: LineProgress[];
}

export function initialProgress(jobs: CartJob[]): StoreProgress[] {
  return jobs.map((job) => ({
    storeId: job.storeId,
    status: 'queued',
    lines: job.lines.map((line) => ({ line, status: 'waiting' as LineStatus })),
  }));
}

/** Applies one engine event, returning a new state (immutable for signals). */
export function applyEvent(state: StoreProgress[], e: ProgressEvent): StoreProgress[] {
  return state.map((store) => {
    if (store.storeId !== e.storeId) return store;
    if (e.type === 'store') return { ...store, status: e.status, message: e.message };
    return {
      ...store,
      lines: store.lines.map((lp) =>
        lp.line.lineId === e.lineId ? { ...lp, status: e.status, result: e.result ?? lp.result } : lp,
      ),
    };
  });
}

const LANDED: ReadonlySet<LineStatus> = new Set(['added', 'substituted']);
const SETTLED: ReadonlySet<LineStatus> = new Set(['added', 'substituted', 'out_of_stock', 'needs_pick', 'skipped', 'failed']);

export function landedCount(store: StoreProgress): number {
  return store.lines.filter((l) => LANDED.has(l.status)).length;
}

export function settledCount(store: StoreProgress): number {
  return store.lines.filter((l) => SETTLED.has(l.status)).length;
}

/** Running cart total for lines that actually landed in the cart. */
export function cartTotal(store: StoreProgress): number {
  return store.lines.reduce((sum, lp) => {
    if (!LANDED.has(lp.status)) return sum;
    const price = lp.status === 'substituted' ? lp.result?.substitute?.unitPrice ?? lp.line.unitPrice : lp.line.unitPrice;
    return sum + (price ?? 0) * lp.line.quantity;
  }, 0);
}

export function overallFraction(state: StoreProgress[]): number {
  const total = state.reduce((n, s) => n + s.lines.length, 0);
  if (total === 0) return 0;
  return state.reduce((n, s) => n + settledCount(s), 0) / total;
}

export function needsAttention(state: StoreProgress[]): LineProgress[] {
  return state.flatMap((s) => s.lines.filter((l) => l.status === 'out_of_stock' || l.status === 'needs_pick' || l.status === 'failed'));
}

export function isFinished(state: StoreProgress[]): boolean {
  return state.length > 0 && state.every((s) => ['done', 'partial', 'failed', 'signed_out'].includes(s.status));
}
