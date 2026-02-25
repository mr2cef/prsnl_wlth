import { describe, it, expect } from 'vitest';
import { formatKpi } from '@/lib/format-kpi';

describe('formatKpi', () => {
  it('returns N/A for null', () => expect(formatKpi(null)).toBe('N/A'));
  it('returns N/A for undefined', () => expect(formatKpi(undefined)).toBe('N/A'));
  it('returns N/A for NaN string', () => expect(formatKpi('abc')).toBe('N/A'));
  it('formats to 2 decimal places by default', () => expect(formatKpi('28.5')).toBe('28.50'));
  it('respects custom decimals', () => expect(formatKpi('0.023456', 6)).toBe('0.023456'));
  it('never returns 0 for null', () => expect(formatKpi(null)).not.toBe('0'));
});
