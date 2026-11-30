import {
  CartJob,
  CartLineResult,
  ProgressEvent,
  StoreConnector,
  StoreId,
  StoreStatus,
} from './models';

export interface StoreRunSummary {
  storeId: StoreId;
  status: StoreStatus;
  results: CartLineResult[];
}

export type ConnectorFactory = (storeId: StoreId) => StoreConnector;

/**
 * Runs cart jobs: stores in parallel, lines within a store in sequence.
 * Emits a ProgressEvent for every state change so the UI can show live progress.
 */
export class CartFillEngine {
  constructor(private readonly connectorFor: ConnectorFactory) {}

  async run(jobs: CartJob[], emit: (e: ProgressEvent) => void): Promise<StoreRunSummary[]> {
    for (const job of jobs) {
      emit({ type: 'store', storeId: job.storeId, status: 'queued' });
      for (const line of job.lines) {
        emit({ type: 'line', storeId: job.storeId, lineId: line.lineId, status: 'waiting' });
      }
    }
    return Promise.all(jobs.map((job) => this.runStore(job, emit)));
  }

  private async runStore(job: CartJob, emit: (e: ProgressEvent) => void): Promise<StoreRunSummary> {
    const { storeId } = job;
    const connector = this.connectorFor(storeId);
    const results: CartLineResult[] = [];

    const finish = (status: StoreStatus, message?: string): StoreRunSummary => {
      emit({ type: 'store', storeId, status, message });
      return { storeId, status, results };
    };

    try {
      await connector.open?.();

      emit({ type: 'store', storeId, status: 'checking_session' });
      const session = await connector.checkSession();
      if (session === 'signed-out') {
        return finish('signed_out', 'Sign in to this store to continue.');
      }
      if (session === 'error') {
        return finish('failed', 'Could not reach the store.');
      }

      emit({ type: 'store', storeId, status: 'filling' });
      for (const line of job.lines) {
        emit({ type: 'line', storeId, lineId: line.lineId, status: 'adding' });
        let result: CartLineResult;
        try {
          result = await connector.addLine(line);
        } catch (err) {
          result = { lineId: line.lineId, status: 'failed', message: errorMessage(err) };
        }
        results.push(result);
        emit({ type: 'line', storeId, lineId: line.lineId, status: result.status, result });
      }

      if (connector.capabilities.readCart && connector.readCartProductIds) {
        emit({ type: 'store', storeId, status: 'verifying' });
        const inCart = new Set(await connector.readCartProductIds());
        for (const r of results) {
          const line = job.lines.find((l) => l.lineId === r.lineId)!;
          const expected = r.status === 'substituted' ? r.substitute?.productId : line.productId;
          if ((r.status === 'added' || r.status === 'substituted') && expected && !inCart.has(expected)) {
            r.status = 'failed';
            r.message = 'Not found in cart after adding.';
            emit({ type: 'line', storeId, lineId: r.lineId, status: 'failed', result: r });
          }
        }
      }

      const ok = results.filter((r) => r.status === 'added' || r.status === 'substituted').length;
      if (ok === results.length) return finish('done');
      if (ok === 0) return finish('failed', 'No items could be added.');
      return finish('partial');
    } catch (err) {
      return finish('failed', errorMessage(err));
    } finally {
      await connector.close?.().catch(() => undefined);
    }
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
