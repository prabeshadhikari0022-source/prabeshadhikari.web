import { describe, expect, it } from 'vitest';
import {
  BAD_STRETCH_SURCHARGE,
  JOLT_RATES,
  buildMailtoUrl,
  calculateBill,
  classifyJolt,
  haversineKm,
} from './billing';
import type { JoltEvent, RideRecord } from '../types';

describe('classifyJolt', () => {
  it('ignores normal road vibration below 0.55g', () => {
    expect(classifyJolt(0.2)).toBeNull();
    expect(classifyJolt(0.54)).toBeNull();
    expect(classifyJolt(NaN)).toBeNull();
  });

  it('classifies minor, major, and severe impacts accurately', () => {
    expect(classifyJolt(0.55)).toBe('minor');
    expect(classifyJolt(1.0)).toBe('major');
    expect(classifyJolt(1.65)).toBe('severe');
  });
});

describe('calculateBill', () => {
  it('computes itemized NPR totals and bad-stretch surcharge for clustered jolts', () => {
    const base = 1_700_000_000_000;
    const jolts: JoltEvent[] = [
      { id: '1', timestamp: base, severity: 'severe', gForce: 1.9, speedKmh: 30, lat: 27.7172, lng: 85.324 },
      { id: '2', timestamp: base + 5_000, severity: 'major', gForce: 1.2, speedKmh: 28, lat: 27.7173, lng: 85.3241 },
      { id: '3', timestamp: base + 10_000, severity: 'minor', gForce: 0.7, speedKmh: 25, lat: 27.7174, lng: 85.3242 },
    ];

    const bill = calculateBill(jolts);
    expect(bill.severeCount).toBe(1);
    expect(bill.majorCount).toBe(1);
    expect(bill.minorCount).toBe(1);
    expect(bill.badStretchCount).toBe(1);
    expect(bill.totalAmount).toBe(
      JOLT_RATES.severe + JOLT_RATES.major + JOLT_RATES.minor + BAD_STRETCH_SURCHARGE
    );
  });
});

describe('haversineKm & buildMailtoUrl', () => {
  it('computes distance between two Kathmandu points', () => {
    const km = haversineKm(27.7172, 85.324, 27.6788, 85.3492);
    expect(km).toBeGreaterThan(4);
    expect(km).toBeLessThan(6);
  });

  it('builds a valid mailto URL with NPR total', () => {
    const ride: RideRecord = {
      id: 'NP-TEST',
      startedAt: 1_700_000_000_000,
      endedAt: 1_700_000_600_000,
      distanceKm: 5.2,
      jolts: [],
      bill: calculateBill([]),
    };
    const url = buildMailtoUrl(ride, 'info@dor.gov.np');
    expect(url.startsWith('mailto:info%40dor.gov.np?subject=')).toBe(true);
  });
});
