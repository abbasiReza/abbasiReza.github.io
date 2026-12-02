import { describe, it, expect } from 'vitest';
import { formatNewsDate, sortNewestFirst } from '@/lib/format';

describe('formatNewsDate', () => {
  it('formats YYYY-MM as a short month and year', () => expect(formatNewsDate('2026-09')).toBe('Sep 2026'));
  it('maps the twelfth month to December', () => expect(formatNewsDate('2024-12')).toBe('Dec 2024'));
  it('keeps a bare year', () => expect(formatNewsDate('2024')).toBe('2024'));
});

describe('sortNewestFirst', () => {
  it('orders items by date, newest first, whatever order the file lists them in', () => {
    const items = [{ date: '2024' }, { date: '2026-09' }, { date: '2025-02' }, { date: '2024-07' }];
    expect(sortNewestFirst(items).map((item) => item.date)).toEqual(['2026-09', '2025-02', '2024-07', '2024']);
  });

  it('does not reorder the input array', () => {
    const items = [{ date: '2024' }, { date: '2026-09' }];
    sortNewestFirst(items);
    expect(items.map((item) => item.date)).toEqual(['2024', '2026-09']);
  });
});
