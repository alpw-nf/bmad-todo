import { describe, it, expect } from 'vitest';

import { formatDate } from './formatDate';

describe('formatDate', () => {
  it('formats same-day morning as "Today, h:mm AM"', () => {
    const now = new Date('2026-04-22T14:00:00');
    const iso = new Date('2026-04-22T09:30:00').toISOString();
    expect(formatDate(iso, now)).toMatch(/^Today, 9:30[  ]AM$/);
  });

  it('formats same-day evening as "Today, h:mm PM"', () => {
    const now = new Date('2026-04-22T22:00:00');
    const iso = new Date('2026-04-22T19:45:00').toISOString();
    expect(formatDate(iso, now)).toMatch(/^Today, 7:45[  ]PM$/);
  });

  it('formats the previous calendar day as "Yesterday"', () => {
    const now = new Date('2026-04-22T10:00:00');
    const iso = new Date('2026-04-21T22:00:00').toISOString();
    expect(formatDate(iso, now)).toBe('Yesterday');
  });

  it('formats a date older than yesterday but same year as "MMM DD"', () => {
    const now = new Date('2026-04-22T10:00:00');
    const iso = new Date('2026-04-17T10:00:00').toISOString();
    const result = formatDate(iso, now);
    expect(result).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/);
    expect(result).toBe('Apr 17');
  });

  it('formats a prior-year date as "MMM DD, YYYY"', () => {
    const now = new Date('2026-04-22T10:00:00');
    const iso = new Date('2025-12-25T10:00:00').toISOString();
    const result = formatDate(iso, now);
    expect(result).toMatch(/^[A-Z][a-z]{2} \d{1,2}, \d{4}$/);
    expect(result).toBe('Dec 25, 2025');
  });

  it('defaults now to the current time when not provided', () => {
    const iso = new Date().toISOString();
    expect(formatDate(iso)).toMatch(/^Today, /);
  });
});
