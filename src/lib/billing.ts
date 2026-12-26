import type { BillBreakdown, JoltEvent, JoltSeverity, NepalOffice, RideRecord } from '../types';

export const JOLT_RATES: Record<JoltSeverity, number> = {
  minor: 10,
  major: 50,
  severe: 200,
};

export const BAD_STRETCH_SURCHARGE = 250;

export const NEPAL_OFFICES: NepalOffice[] = [
  {
    id: 'dor',
    name: 'Department of Roads (DoR)',
    nepaliName: 'सडक विभाग, नेपाल सरकार',
    email: 'info@dor.gov.np',
  },
  {
    id: 'mopit',
    name: 'Ministry of Physical Infrastructure & Transport',
    nepaliName: 'भौतिक पूर्वाधार तथा यातायात मन्त्रालय',
    email: 'info@mopit.gov.np',
  },
  {
    id: 'kmc',
    name: 'Kathmandu Metropolitan City (Infrastructure)',
    nepaliName: 'काठमाडौं महानगरपालिका',
    email: 'info@kathmandu.gov.np',
  },
  {
    id: 'hello-sarkar',
    name: 'Hello Sarkar (Prime Minister Office)',
    nepaliName: 'हेलो सरकार (प्रधानमन्त्री कार्यालय)',
    email: '1111@opmcm.gov.np',
  },
];

/**
 * Classifies an accelerometer delta-G spike into a pothole jolt severity.
 * Normal bike vibration stays below 0.55g; anything >= 0.55g is logged.
 */
export function classifyJolt(deltaG: number): JoltSeverity | null {
  if (!Number.isFinite(deltaG) || deltaG < 0.55) return null;
  if (deltaG >= 1.65) return 'severe';
  if (deltaG >= 1.0) return 'major';
  return 'minor';
}

/**
 * Great-circle distance in kilometers between two GPS coordinates.
 */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Computes itemized NPR bump bill from a list of jolts.
 * A "bad-stretch surcharge" (रू 250) is added whenever 3+ jolts cluster
 * within 20 seconds or 200 meters (non-overlapping clusters).
 */
export function calculateBill(jolts: JoltEvent[]): BillBreakdown {
  let severeCount = 0;
  let majorCount = 0;
  let minorCount = 0;

  for (const jolt of jolts) {
    if (jolt.severity === 'severe') severeCount += 1;
    else if (jolt.severity === 'major') majorCount += 1;
    else minorCount += 1;
  }

  const sorted = [...jolts].sort((a, b) => a.timestamp - b.timestamp);
  let badStretchCount = 0;
  let i = 0;
  while (i + 2 < sorted.length) {
    const start = sorted[i];
    const third = sorted[i + 2];
    const withinTime = third.timestamp - start.timestamp <= 20_000;
    const hasCoords =
      start.lat !== null &&
      start.lng !== null &&
      third.lat !== null &&
      third.lng !== null;
    const withinDist = hasCoords
      ? haversineKm(start.lat!, start.lng!, third.lat!, third.lng!) <= 0.2
      : false;

    if (withinTime || withinDist) {
      badStretchCount += 1;
      i += 3;
    } else {
      i += 1;
    }
  }

  const severeAmount = severeCount * JOLT_RATES.severe;
  const majorAmount = majorCount * JOLT_RATES.major;
  const minorAmount = minorCount * JOLT_RATES.minor;
  const badStretchAmount = badStretchCount * BAD_STRETCH_SURCHARGE;

  return {
    severeCount,
    majorCount,
    minorCount,
    badStretchCount,
    severeAmount,
    majorAmount,
    minorAmount,
    badStretchAmount,
    totalJolts: jolts.length,
    totalAmount: severeAmount + majorAmount + minorAmount + badStretchAmount,
  };
}

export function formatNPR(amount: number): string {
  return `रू ${amount.toLocaleString('en-IN')}`;
}

export function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildOfficialReportText(ride: RideRecord): string {
  const dateStr = new Date(ride.startedAt).toLocaleString();
  const durationStr = formatDuration(ride.endedAt - ride.startedAt);
  const gpsLines = ride.jolts
    .filter((j) => j.lat !== null && j.lng !== null)
    .slice(0, 10)
    .map(
      (j, idx) =>
        `${idx + 1}. [${j.severity.toUpperCase()}] ${j.gForce.toFixed(2)}g @ ${j.speedKmh.toFixed(0)} km/h — https://maps.google.com/?q=${j.lat!.toFixed(5)},${j.lng!.toFixed(5)}`
    );

  return [
    'DEAR SARKAR · नेपाल सरकार — सडक खाल्डो बिल (POTHOLE BUMP BILL)',
    '============================================================',
    `Ride ID: ${ride.id}`,
    `Date: ${dateStr}`,
    `Distance: ${ride.distanceKm.toFixed(2)} km | Duration: ${durationStr}`,
    `Total Jolts Recorded: ${ride.bill.totalJolts}`,
    '',
    'ITEMIZED BILL:',
    `- Severe impact (${ride.bill.severeCount} × रू ${JOLT_RATES.severe}): ${formatNPR(ride.bill.severeAmount)}`,
    `- Major impact (${ride.bill.majorCount} × रू ${JOLT_RATES.major}): ${formatNPR(ride.bill.majorAmount)}`,
    `- Minor impact (${ride.bill.minorCount} × रू ${JOLT_RATES.minor}): ${formatNPR(ride.bill.minorAmount)}`,
    `- Bad-stretch surcharge (${ride.bill.badStretchCount} × रू ${BAD_STRETCH_SURCHARGE}): ${formatNPR(ride.bill.badStretchAmount)}`,
    `TOTAL DUE: ${formatNPR(ride.bill.totalAmount)}`,
    '',
    gpsLines.length > 0 ? 'GPS PROOF (Top Pothole Locations):' : 'GPS PROOF: Location permission was not enabled during this ride.',
    ...gpsLines,
    '',
    'Submitted via Dear Sarkar Civic Road Tracker (Nepal)',
  ].join('\n');
}

export function buildMailtoUrl(ride: RideRecord, officeEmail: string): string {
  const subject = `[Dear Sarkar] Road Pothole Bump Bill — ${formatNPR(ride.bill.totalAmount)} (${ride.bill.totalJolts} jolts, ${ride.distanceKm.toFixed(1)} km)`;
  const body = buildOfficialReportText(ride);
  return `mailto:${encodeURIComponent(officeEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
