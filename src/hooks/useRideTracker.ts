import { useCallback, useEffect, useRef, useState } from 'react';
import { calculateBill, classifyJolt, haversineKm } from '../lib/billing';
import type { JoltEvent, JoltSeverity, RideRecord } from '../types';

interface SensorState {
  isRiding: boolean;
  startedAt: number | null;
  elapsedMs: number;
  distanceKm: number;
  speedKmh: number;
  currentCoords: { lat: number; lng: number } | null;
  liveGForce: number;
  jolts: JoltEvent[];
  motionStatus: 'idle' | 'active' | 'permission-needed' | 'unavailable';
  gpsStatus: 'idle' | 'active' | 'unavailable';
}

const JOLT_COOLDOWN_MS = 650;

export function useRideTracker(onRideFinished: (ride: RideRecord) => void) {
  const [state, setState] = useState<SensorState>({
    isRiding: false,
    startedAt: null,
    elapsedMs: 0,
    distanceKm: 0,
    speedKmh: 0,
    currentCoords: null,
    liveGForce: 0,
    jolts: [],
    motionStatus: 'idle',
    gpsStatus: 'idle',
  });

  const lastJoltTimeRef = useRef<number>(0);
  const lastCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const speedRef = useRef<number>(0);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Elapsed timer while riding
  useEffect(() => {
    if (!state.isRiding || !state.startedAt) return;
    const id = window.setInterval(() => {
      setState((prev) =>
        prev.isRiding && prev.startedAt
          ? { ...prev, elapsedMs: Date.now() - prev.startedAt }
          : prev
      );
    }, 500);
    return () => window.clearInterval(id);
  }, [state.isRiding, state.startedAt]);

  const recordJolt = useCallback((severity: JoltSeverity, gForce: number) => {
    const now = Date.now();
    if (now - lastJoltTimeRef.current < JOLT_COOLDOWN_MS) return;
    lastJoltTimeRef.current = now;

    const coords = lastCoordsRef.current;
    const newJolt: JoltEvent = {
      id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      severity,
      gForce,
      speedKmh: speedRef.current,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
    };

    setState((prev) => ({
      ...prev,
      jolts: [newJolt, ...prev.jolts],
    }));
  }, []);

  // DeviceMotion listener during active ride
  useEffect(() => {
    if (!state.isRiding) return;

    const handleMotion = (event: DeviceMotionEvent) => {
      const acc = event.acceleration ?? event.accelerationIncludingGravity;
      if (!acc) return;
      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;

      // Convert m/s^2 to g; subtract 1g baseline when using accelerationIncludingGravity
      const rawMagG = Math.sqrt(x * x + y * y + z * z) / 9.81;
      const deltaG = event.acceleration ? rawMagG : Math.abs(rawMagG - 1.0);

      setState((prev) => ({ ...prev, liveGForce: Number(deltaG.toFixed(2)) }));

      const severity = classifyJolt(deltaG);
      if (severity) {
        recordJolt(severity, deltaG);
      }
    };

    if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) {
      window.addEventListener('devicemotion', handleMotion);
      return () => window.removeEventListener('devicemotion', handleMotion);
    }
  }, [state.isRiding, recordJolt]);

  // Geolocation watcher during active ride
  useEffect(() => {
    if (!state.isRiding) return;
    if (!('geolocation' in navigator)) {
      setState((prev) => ({ ...prev, gpsStatus: 'unavailable' }));
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const prevCoords = lastCoordsRef.current;
        let addedKm = 0;

        if (prevCoords) {
          const step = haversineKm(prevCoords.lat, prevCoords.lng, next.lat, next.lng);
          // Filter GPS jitter (< 5m) and unrealistic teleports (> 0.5km/tick)
          if (step >= 0.005 && step <= 0.5) {
            addedKm = step;
          }
        }

        lastCoordsRef.current = next;
        const speedKmh =
          pos.coords.speed !== null && pos.coords.speed >= 0
            ? pos.coords.speed * 3.6
            : speedRef.current;
        speedRef.current = speedKmh;

        setState((prev) => ({
          ...prev,
          gpsStatus: 'active',
          currentCoords: next,
          speedKmh,
          distanceKm: prev.distanceKm + addedKm,
        }));
      },
      () => {
        setState((prev) => ({ ...prev, gpsStatus: 'unavailable' }));
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [state.isRiding]);

  const startRide = useCallback(async () => {
    let motionStatus: SensorState['motionStatus'] = 'unavailable';

    if (typeof window !== 'undefined' && 'DeviceMotionEvent' in window) {
      const DME = DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DME.requestPermission === 'function') {
        try {
          const perm = await DME.requestPermission();
          motionStatus = perm === 'granted' ? 'active' : 'permission-needed';
        } catch {
          motionStatus = 'permission-needed';
        }
      } else {
        motionStatus = 'active';
      }
    }

    if ('wakeLock' in navigator) {
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
      } catch {
        // Wake lock optional
      }
    }

    lastJoltTimeRef.current = 0;
    lastCoordsRef.current = null;
    speedRef.current = 0;

    setState({
      isRiding: true,
      startedAt: Date.now(),
      elapsedMs: 0,
      distanceKm: 0,
      speedKmh: 0,
      currentCoords: null,
      liveGForce: 0,
      jolts: [],
      motionStatus,
      gpsStatus: 'geolocation' in navigator ? 'active' : 'unavailable',
    });
  }, []);

  const stopRide = useCallback(() => {
    const current = stateRef.current;
    if (!current.isRiding || !current.startedAt) return;

    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }

    const endedAt = Date.now();
    const sortedJolts = [...current.jolts].sort((a, b) => a.timestamp - b.timestamp);
    const ride: RideRecord = {
      id: `NP-${new Date(current.startedAt).toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`,
      startedAt: current.startedAt,
      endedAt,
      distanceKm: Number(current.distanceKm.toFixed(2)),
      jolts: sortedJolts,
      bill: calculateBill(sortedJolts),
    };

    setState((prev) => ({
      ...prev,
      isRiding: false,
      liveGForce: 0,
      motionStatus: 'idle',
      gpsStatus: 'idle',
    }));

    onRideFinished(ride);
  }, [onRideFinished]);

  const addManualJolt = useCallback(
    (severity: JoltSeverity) => {
      if (!stateRef.current.isRiding) return;
      const gMap: Record<JoltSeverity, number> = {
        minor: 0.72,
        major: 1.25,
        severe: 1.95,
      };
      // Bypass cooldown for explicit manual/test taps
      lastJoltTimeRef.current = 0;
      const coords = lastCoordsRef.current ?? {
        lat: 27.7172 + (Math.random() - 0.5) * 0.012,
        lng: 85.324 + (Math.random() - 0.5) * 0.012,
      };
      const now = Date.now();
      const newJolt: JoltEvent = {
        id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: now,
        severity,
        gForce: gMap[severity],
        speedKmh: speedRef.current || 28,
        lat: coords.lat,
        lng: coords.lng,
      };
      setState((prev) => ({
        ...prev,
        distanceKm: prev.distanceKm === 0 ? 0.35 : Number((prev.distanceKm + 0.18).toFixed(2)),
        jolts: [newJolt, ...prev.jolts],
      }));
    },
    []
  );

  return {
    ...state,
    startRide,
    stopRide,
    addManualJolt,
  };
}
