import { partitionSavedSales } from '../savedPurge';

function dateStr(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function makeSale(id: string, start: number, end: number) {
  return { id, startDate: dateStr(start), endDate: dateStr(end) };
}

describe('partitionSavedSales', () => {
  it('keeps active sales', () => {
    const sales = [makeSale('a', -1, 1)]; // started yesterday, ends tomorrow
    const result = partitionSavedSales(sales, ['a']);
    expect(result.keep).toHaveLength(1);
    expect(result.remove).toEqual([]);
  });

  it('keeps upcoming sales', () => {
    const sales = [makeSale('a', 5, 7)];
    const result = partitionSavedSales(sales, ['a']);
    expect(result.keep).toHaveLength(1);
    expect(result.remove).toEqual([]);
  });

  it('keeps last-day (ending) sales', () => {
    const sales = [makeSale('a', -1, 0)]; // ends today
    const result = partitionSavedSales(sales, ['a']);
    expect(result.keep).toHaveLength(1);
    expect(result.remove).toEqual([]);
  });

  it('removes sales that ended yesterday', () => {
    const sales = [makeSale('a', -3, -1)];
    const result = partitionSavedSales(sales, ['a']);
    expect(result.keep).toEqual([]);
    expect(result.remove).toEqual(['a']);
  });

  it('removes ids whose fetch returned null (deleted upstream)', () => {
    const result = partitionSavedSales([null], ['ghost-id']);
    expect(result.keep).toEqual([]);
    expect(result.remove).toEqual(['ghost-id']);
  });

  it('handles a mixed batch', () => {
    const active = makeSale('keep-active', -1, 1);
    const upcoming = makeSale('keep-upcoming', 3, 4);
    const ended = makeSale('drop-ended', -5, -2);
    const fetched = [active, upcoming, ended, null];
    const ids = ['keep-active', 'keep-upcoming', 'drop-ended', 'drop-null'];

    const result = partitionSavedSales(fetched, ids);
    expect(result.keep.map((s) => s.id)).toEqual(['keep-active', 'keep-upcoming']);
    expect(result.remove).toEqual(['drop-ended', 'drop-null']);
  });

  it('returns empty result for empty inputs', () => {
    expect(partitionSavedSales([], [])).toEqual({ keep: [], remove: [] });
  });
});
