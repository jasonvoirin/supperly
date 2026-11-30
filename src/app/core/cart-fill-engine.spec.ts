import { CartFillEngine } from './cart-fill-engine';
import { MockConnector } from '../connectors/mock-connector';
import { applyEvent, cartTotal, initialProgress, isFinished, landedCount, overallFraction } from './fill-progress';
import { CartJob, ProgressEvent } from './models';
import { demoJobs } from './demo-data';

function job(storeId: CartJob['storeId'], ids: string[]): CartJob {
  return {
    jobId: `job-${storeId}`,
    householdId: 'h',
    planWeekId: 'w',
    storeId,
    createdAt: '2026-11-30T00:00:00Z',
    lines: ids.map((id, i) => ({
      lineId: `${storeId}-${i}`,
      ingredientKey: `k${i}`,
      productId: id,
      name: id,
      quantity: 1,
      unitPrice: 2,
      source: 'plan' as const,
    })),
  };
}

describe('CartFillEngine', () => {
  it('fills every store and reports per-line outcomes', async () => {
    const engine = new CartFillEngine((s) => new MockConnector(s));
    const events: ProgressEvent[] = [];
    const summaries = await engine.run(
      [job('walmart', ['A', 'B-OOS']), job('costco', ['C', 'D-SUB'])],
      (e) => events.push(e),
    );

    const walmart = summaries.find((s) => s.storeId === 'walmart')!;
    const costco = summaries.find((s) => s.storeId === 'costco')!;
    expect(walmart.status).toBe('partial');
    expect(walmart.results.map((r) => r.status)).toEqual(['added', 'out_of_stock']);
    expect(costco.status).toBe('done');
    expect(costco.results[1].status).toBe('substituted');

    // Every line goes waiting -> adding -> final.
    const lineEvents = events.filter((e) => e.type === 'line' && e.lineId === 'walmart-0').map((e) => (e as { status: string }).status);
    expect(lineEvents).toEqual(['waiting', 'adding', 'added']);
  });

  it('pauses a store when the shopper is signed out', async () => {
    const engine = new CartFillEngine((s) => new MockConnector(s, { session: 'signed-out' }));
    const [summary] = await engine.run([job('walmart', ['A'])], () => undefined);
    expect(summary.status).toBe('signed_out');
    expect(summary.results).toEqual([]);
  });

  it('marks a line failed when it is missing from the cart on read-back', async () => {
    class LyingConnector extends MockConnector {
      override async readCartProductIds(): Promise<string[]> {
        return [];
      }
    }
    const engine = new CartFillEngine((s) => new LyingConnector(s));
    const [summary] = await engine.run([job('walmart', ['A'])], () => undefined);
    expect(summary.results[0].status).toBe('failed');
    expect(summary.status).toBe('failed');
  });

  it('turns a connector exception into a failed line, not a crashed run', async () => {
    class Broken extends MockConnector {
      override async addLine(): Promise<never> {
        throw new Error('boom');
      }
    }
    const engine = new CartFillEngine((s) => new Broken(s));
    const [summary] = await engine.run([job('walmart', ['A'])], () => undefined);
    expect(summary.results[0]).toMatchObject({ status: 'failed', message: 'boom' });
  });
});

describe('fill progress view model', () => {
  it('tracks progress, totals and completion from engine events', async () => {
    const jobs = demoJobs();
    let state = initialProgress(jobs);
    expect(overallFraction(state)).toBe(0);

    const engine = new CartFillEngine((s) => new MockConnector(s));
    await engine.run(jobs, (e) => (state = applyEvent(state, e)));

    expect(isFinished(state)).toBe(true);
    expect(overallFraction(state)).toBe(1);
    const costco = state.find((s) => s.storeId === 'costco')!;
    expect(landedCount(costco)).toBe(3); // chicken is out of stock in the demo
    expect(cartTotal(costco)).toBeCloseTo(11.99 + 10.49 + 15.99, 2);
  });
});
