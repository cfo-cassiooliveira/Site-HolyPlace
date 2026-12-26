import { describe, expect, it } from 'vitest';
import { EDITION_STATES, getEditionState, getTimeRemaining, parseInstant } from '../../js/modules/edition-state.js';

// 5º Holy Place: 20 a 22/11/2026 em Batatais-SP (-03:00).
const holyPlace = { startDate: '2026-11-20T00:00:00-03:00', endDate: '2026-11-22T23:59:59-03:00' };
const at = (iso) => Date.parse(iso);

describe('edition state: day and month rollover in -03:00', () => {
  it('flips to happening at local midnight of the first day, not at UTC midnight', () => {
    expect(getEditionState(holyPlace, at('2026-11-19T23:59:59-03:00'))).toBe(EDITION_STATES.SCHEDULED);
    expect(getEditionState(holyPlace, at('2026-11-20T00:00:00-03:00'))).toBe(EDITION_STATES.HAPPENING);
    // 21h do dia 19 local já é 00h do dia 20 em UTC: ainda não começou para quem está em Batatais.
    expect(getEditionState(holyPlace, at('2026-11-20T00:00:00Z'))).toBe(EDITION_STATES.SCHEDULED);
  });

  it('stays happening for the three days and finishes right after the last second', () => {
    for (const day of ['2026-11-20T12:00', '2026-11-21T12:00', '2026-11-22T12:00', '2026-11-22T23:59:59']) {
      expect(getEditionState(holyPlace, at(`${day}-03:00`)), day).toBe(EDITION_STATES.HAPPENING);
    }
    expect(getEditionState(holyPlace, at('2026-11-22T23:59:59.001-03:00'))).toBe(EDITION_STATES.FINISHED);
    expect(getEditionState(holyPlace, at('2026-11-23T00:00:00-03:00'))).toBe(EDITION_STATES.FINISHED);
  });

  it('handles a month and year boundary (31/12 to 01/01)', () => {
    const edition = { startDate: '2026-12-31T22:00:00-03:00', endDate: '2027-01-01T02:00:00-03:00' };
    expect(getEditionState(edition, at('2026-12-31T21:59:59-03:00'))).toBe(EDITION_STATES.SCHEDULED);
    expect(getEditionState(edition, at('2027-01-01T00:30:00-03:00'))).toBe(EDITION_STATES.HAPPENING);
    expect(getEditionState(edition, at('2027-01-01T02:00:01-03:00'))).toBe(EDITION_STATES.FINISHED);
  });

  it('counts calendar days across a month change (30/11 to 02/12 = 2 days)', () => {
    const remaining = getTimeRemaining(at('2026-12-02T00:00:00-03:00'), at('2026-11-30T00:00:00-03:00'));
    expect(remaining).toMatchObject({ days: 2, hours: 0, minutes: 0 });
  });
});

describe('edition state: equivalent instants and device clock', () => {
  it('treats Z and -03:00 dates for the same instant identically', () => {
    const withZ = { startDate: '2026-11-20T03:00:00Z', endDate: '2026-11-23T02:59:59Z' };
    expect(parseInstant(withZ.startDate)).toBe(parseInstant(holyPlace.startDate));
    expect(parseInstant(withZ.endDate)).toBe(parseInstant(holyPlace.endDate));
    for (const now of [at('2026-11-19T23:59:59-03:00'), at('2026-11-20T00:00:00-03:00'), at('2026-11-23T00:00:00-03:00')]) {
      expect(getEditionState(withZ, now)).toBe(getEditionState(holyPlace, now));
    }
  });

  it('rejects offsets written without colon or dates without time', () => {
    expect(parseInstant('2026-11-20T00:00:00-0300')).toBeNull();
    expect(parseInstant('2026-11-20')).toBeNull();
  });

  it('follows the injected clock: a fast device clock sees the event as finished, a slow one as scheduled', () => {
    const real = at('2026-11-21T10:00:00-03:00');
    const hoursAhead = real + 3 * 24 * 3_600_000;
    const hoursBehind = real - 3 * 24 * 3_600_000;
    expect(getEditionState(holyPlace, real)).toBe(EDITION_STATES.HAPPENING);
    expect(getEditionState(holyPlace, hoursAhead)).toBe(EDITION_STATES.FINISHED);
    expect(getEditionState(holyPlace, hoursBehind)).toBe(EDITION_STATES.SCHEDULED);
  });

  it('is independent of the process time zone (pure function of the instants)', () => {
    const before = process.env.TZ;
    process.env.TZ = 'Asia/Tokyo';
    try {
      expect(getEditionState(holyPlace, at('2026-11-19T23:59:59-03:00'))).toBe(EDITION_STATES.SCHEDULED);
    } finally {
      if (before === undefined) delete process.env.TZ;
      else process.env.TZ = before;
    }
  });
});

describe('time remaining: boundaries', () => {
  it('shows 0 minutes at less than 60 s and 1 minute at exactly 60 s', () => {
    expect(getTimeRemaining(60_000 - 1, 0)).toMatchObject({ days: 0, hours: 0, minutes: 0 });
    expect(getTimeRemaining(60_000, 0)).toMatchObject({ days: 0, hours: 0, minutes: 1 });
  });

  it('rolls 59 minutes into 1 hour and 23h59 into 1 day', () => {
    expect(getTimeRemaining(3_600_000, 0)).toMatchObject({ hours: 1, minutes: 0 });
    expect(getTimeRemaining(86_400_000, 0)).toMatchObject({ days: 1, hours: 0, minutes: 0 });
    expect(getTimeRemaining(86_400_000 - 60_000, 0)).toMatchObject({ days: 0, hours: 23, minutes: 59 });
  });
});
