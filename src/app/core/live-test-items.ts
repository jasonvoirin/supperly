import { CartJob, CartLine, StoreId } from './models';

/**
 * Items for the first LIVE test on a real phone.
 *
 * Replace the productId values with real ones from your own order history:
 *  - Walmart:   the number at the end of a product URL, walmart.com/ip/<name>/<ID>
 *  - Costco:    the item number on the product page ("Item 1105423")
 *  - Sam's Club: the item number at the end of the product URL
 *
 * Keep this list short (2–3 items per store) until the selectors are verified.
 */
const ITEMS: Record<'walmart' | 'costco' | 'samsclub', Array<Pick<CartLine, 'name' | 'productId' | 'quantity'>>> = {
  walmart: [
    { name: 'TODO: Walmart item 1', productId: 'REPLACE_ME', quantity: 1 },
  ],
  costco: [
    { name: 'TODO: Costco item 1', productId: 'REPLACE_ME', quantity: 1 },
  ],
  samsclub: [
    { name: "TODO: Sam's Club item 1", productId: 'REPLACE_ME', quantity: 1 },
  ],
};

export function liveTestJobs(): CartJob[] {
  return (Object.keys(ITEMS) as Array<keyof typeof ITEMS>)
    .map((storeId) => ({
      jobId: `live-${storeId}`,
      householdId: 'live-test',
      planWeekId: 'live-test',
      storeId: storeId as StoreId,
      createdAt: new Date().toISOString(),
      lines: ITEMS[storeId]
        .filter((i) => i.productId !== 'REPLACE_ME')
        .map((i, n) => ({
          lineId: `${storeId}-live-${n}`,
          ingredientKey: `test:${n}`,
          source: 'plan' as const,
          ...i,
        })),
    }))
    .filter((job) => job.lines.length > 0);
}
