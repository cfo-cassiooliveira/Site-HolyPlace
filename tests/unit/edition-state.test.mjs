import { describe, expect, it } from 'vitest';
import {
  EDITION_STATES,
  getEditionState,
  getEditionWindow,
  getTimeRemaining,
  parseInstant,
} from '../../js/modules/edition-state.js';

const START = '2027-03-12T19:00:00-03:00';
const END = '2027-03-14T13:00:00-03:00';
const startMs = Date.parse(START);
const endMs = Date.parse(END);
const edition = { startDate: START, endDate: END };

describe('getEditionState', () => {
  it('returns soon when there is no start date', () => {
    expect(getEditionState({}, startMs)).toBe(EDITION_STATES.SOON);
    expect(getEditionState(null, startMs)).toBe(EDITION_STATES.SOON);
    expect(getEditionState({ startDate: null }, startMs)).toBe(EDITION_STATES.SOON);
  });

  it('ignores dates without offset or invalid, falling back to soon', () => {
    expect(getEditionState({ startDate: '2027-03-12T19:00:00' }, startMs)).toBe('soon');
    expect(getEditionState({ startDate: '2027-13-45T99:00:00-03:00' }, startMs)).toBe('soon');
    expect(getEditionState({ startDate: 12345 }, startMs)).toBe('soon');
  });

  it('returns scheduled before the start, down to one millisecond before', () => {
    expect(getEditionState(edition, startMs - 1)).toBe(EDITION_STATES.SCHEDULED);
    expect(getEditionState(edition, startMs - 90 * 86_400_000)).toBe('scheduled');
  });

  it('returns happening at the exact start and at the exact end', () => {
    expect(getEditionState(edition, startMs)).toBe(EDITION_STATES.HAPPENING);
    expect(getEditionState(edition, endMs)).toBe(EDITION_STATES.HAPPENING);
  });

  it('returns finished one millisecond after the end', () => {
    expect(getEditionState(edition, endMs + 1)).toBe(EDITION_STATES.FINISHED);
  });

  it('honors the -03:00 offset (22:00Z is the same instant as 19:00-03:00)', () => {
    const utcEdition = { startDate: '2027-03-12T22:00:00Z', endDate: END };
    expect(getEditionState(utcEdition, startMs - 1)).toBe('scheduled');
    expect(getEditionState(utcEdition, startMs)).toBe('happening');
    // 19:00 sem offset de Brasília seria 3 h depois: aqui a fronteira é 19:00-03:00 = 22:00Z.
    expect(getEditionState(edition, Date.parse('2027-03-12T21:59:59Z'))).toBe('scheduled');
    expect(getEditionState(edition, Date.parse('2027-03-12T22:00:00Z'))).toBe('happening');
  });

  it('returns soon when now is not a finite instant', () => {
    expect(getEditionState(edition, Number.NaN)).toBe('soon');
    expect(getEditionState(edition, Infinity)).toBe('soon');
    expect(getEditionState(edition, new Date('invalid'))).toBe('soon');
  });

  it('accepts a Date as now', () => {
    expect(getEditionState(edition, new Date(startMs))).toBe('happening');
  });

  it('assumes a 24 h window when the end is missing or before the start', () => {
    const noEnd = { startDate: START };
    expect(getEditionState(noEnd, startMs + 86_400_000)).toBe('happening');
    expect(getEditionState(noEnd, startMs + 86_400_001)).toBe('finished');
    const badEnd = { startDate: START, endDate: '2027-03-01T10:00:00-03:00' };
    expect(getEditionWindow(badEnd).end).toBe(startMs + 86_400_000);
  });
});

describe('parseInstant', () => {
  it('parses offsets and rejects non-strings', () => {
    expect(parseInstant(START)).toBe(startMs);
    expect(parseInstant('2027-03-12T19:00-03:00')).toBe(startMs);
    expect(parseInstant(undefined)).toBeNull();
  });
});

describe('getTimeRemaining', () => {
  it('splits into whole days, hours and minutes', () => {
    const now = startMs - (2 * 86_400_000 + 3 * 3_600_000 + 4 * 60_000 + 59_000);
    expect(getTimeRemaining(startMs, now)).toMatchObject({ days: 2, hours: 3, minutes: 4 });
  });

  it('never goes negative', () => {
    expect(getTimeRemaining(startMs, startMs + 5000)).toEqual({ totalMs: 0, days: 0, hours: 0, minutes: 0 });
    expect(getTimeRemaining(startMs, new Date(startMs))).toMatchObject({ totalMs: 0 });
  });
});
