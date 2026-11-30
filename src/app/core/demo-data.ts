import { CartJob, CartLine, Store, StoreId } from './models';

export const STORES: Record<StoreId, Store> = {
  walmart: { id: 'walmart', name: 'Walmart', color: '#0071dc' },
  costco: { id: 'costco', name: 'Costco', color: '#e31837' },
  samsclub: { id: 'samsclub', name: "Sam's Club", color: '#0067a0' },
  kroger: { id: 'kroger', name: 'Kroger', color: '#21409a' },
  mock: { id: 'mock', name: 'Test Store', color: '#6b7280' },
};

function line(
  storeId: StoreId,
  n: number,
  name: string,
  productId: string,
  quantity: number,
  unitPrice: number,
  ingredientKey: string,
  extra: Partial<CartLine> = {},
): CartLine {
  return { lineId: `${storeId}-${n}`, name, productId, quantity, unitPrice, ingredientKey, source: 'plan', ...extra };
}

/**
 * A sample approved week, already routed to stores by product memory.
 * Product ids ending in -OOS / -SUB / -PICK trigger those outcomes in demo mode.
 */
export function demoJobs(): CartJob[] {
  const base = { householdId: 'demo-household', planWeekId: '2026-W49', createdAt: new Date().toISOString() };
  return [
    {
      ...base,
      jobId: 'job-walmart',
      storeId: 'walmart',
      lines: [
        line('walmart', 1, 'Great Value Shredded Cheddar, 8 oz', 'WM-10452-CHED', 2, 2.47, 'cheese:cheddar-shredded'),
        line('walmart', 2, 'Old El Paso Taco Shells, 12 ct', 'WM-20031-TACO', 1, 1.98, 'tortilla:taco-shell'),
        line('walmart', 3, 'Fresh Roma Tomatoes, per lb', 'WM-30090-ROMA', 2, 1.12, 'produce:tomato-roma'),
        line('walmart', 4, 'Hidden Valley Ranch, 16 oz', 'WM-40122-RANCH-SUB', 1, 3.68, 'condiment:ranch'),
        line('walmart', 5, 'Fresh Cilantro, bunch', 'WM-50011-CIL', 1, 0.78, 'produce:cilantro'),
        line('walmart', 6, 'Paper towels, 6 rolls', 'WM-60210-PT', 1, 11.97, 'household:paper-towels', { source: 'recurring' }),
      ],
    },
    {
      ...base,
      jobId: 'job-costco',
      storeId: 'costco',
      lines: [
        line('costco', 1, 'Kirkland Signature Organic Penne, 6 x 1 lb', 'CO-1105423', 1, 11.99, 'pasta:penne'),
        line('costco', 2, 'Kirkland Signature Marinara, 3 x 32 oz', 'CO-1134980', 1, 10.49, 'sauce:marinara'),
        line('costco', 3, 'Kirkland Signature Chicken Breasts, ~6 lb', 'CO-0019720-OOS', 1, 23.94, 'meat:chicken-breast'),
        line('costco', 4, 'Kirkland Signature Parmigiano Reggiano', 'CO-0068720', 1, 15.99, 'cheese:parmesan'),
      ],
    },
    {
      ...base,
      jobId: 'job-samsclub',
      storeId: 'samsclub',
      lines: [
        line('samsclub', 1, "Member's Mark Large Eggs, 5 dozen", 'SC-980012', 1, 9.98, 'dairy:eggs'),
        line('samsclub', 2, "Member's Mark Ground Beef 80/20, ~5 lb", 'SC-980331', 1, 22.4, 'meat:ground-beef'),
        line('samsclub', 3, 'Avocados, 6 ct', 'SC-980477-PICK', 1, 5.98, 'produce:avocado'),
        line('samsclub', 4, "Member's Mark Milk, 2 x 1 gal", 'SC-980500', 1, 6.48, 'dairy:milk-2pct', { source: 'recurring' }),
      ],
    },
  ];
}
