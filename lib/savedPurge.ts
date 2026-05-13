import { getSaleStatus } from './dates';

interface PurgeableSale {
  id: string;
  startDate: string;
  endDate: string;
  saleHours?: string;
}

/**
 * Partition a fetched saved-sales list into keepers and ids to remove.
 *
 * Inputs are aligned positionally with `savedIds`: a null at index i means
 * the sale at savedIds[i] could not be fetched (deleted upstream) and should
 * be purged. Anything with status 'ended' is also purged.
 */
export function partitionSavedSales<T extends PurgeableSale>(
  fetched: (T | null)[],
  savedIds: string[],
  now: Date = new Date()
): { keep: T[]; remove: string[] } {
  const keep: T[] = [];
  const remove: string[] = [];

  for (let i = 0; i < savedIds.length; i++) {
    const sale = fetched[i];
    const id = savedIds[i];

    if (!sale) {
      remove.push(id);
      continue;
    }

    const status = getSaleStatus(sale.startDate, sale.endDate, sale.saleHours);
    if (status === 'ended') {
      remove.push(id);
    } else {
      keep.push(sale);
    }
  }

  return { keep, remove };
}
