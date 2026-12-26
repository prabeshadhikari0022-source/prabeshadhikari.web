import type { RideRecord } from '../types';

const STORAGE_KEY = 'dear_sarkar_rides_v1';

export function loadRides(): RideRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRides(rides: RideRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rides));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
