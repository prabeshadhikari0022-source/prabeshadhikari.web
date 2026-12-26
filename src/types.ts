export type JoltSeverity = 'minor' | 'major' | 'severe';

export interface JoltEvent {
  id: string;
  timestamp: number;
  severity: JoltSeverity;
  gForce: number;
  speedKmh: number;
  lat: number | null;
  lng: number | null;
}

export interface BillBreakdown {
  severeCount: number;
  majorCount: number;
  minorCount: number;
  badStretchCount: number;
  severeAmount: number;
  majorAmount: number;
  minorAmount: number;
  badStretchAmount: number;
  totalJolts: number;
  totalAmount: number;
}

export interface RideRecord {
  id: string;
  startedAt: number;
  endedAt: number;
  distanceKm: number;
  jolts: JoltEvent[];
  bill: BillBreakdown;
  routeLabel?: string;
}

export interface NepalOffice {
  id: string;
  name: string;
  nepaliName: string;
  email: string;
}
