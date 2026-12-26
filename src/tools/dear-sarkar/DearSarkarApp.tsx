import { useCallback, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  FileText,
  History,
  MapPin,
  Navigation,
  Play,
  Square,
  Trash2,
  Zap,
} from 'lucide-react';
import { BumpBillCard } from '../../components/BumpBillCard';
import { PotholeMap } from '../../components/PotholeMap';
import { useRideTracker } from '../../hooks/useRideTracker';
import { calculateBill, formatDuration, formatNPR } from '../../lib/billing';
import { loadRides, saveRides } from '../../lib/storage';
import type { JoltEvent, RideRecord } from '../../types';

type Tab = 'ride' | 'bill' | 'history';

function createDemoRide(): RideRecord {
  const now = Date.now();
  const startedAt = now - 18 * 60_000;
  const basePoints: Array<[number, number, JoltEvent['severity'], number]> = [
    [27.6788, 85.3492, 'minor', 0.72],
    [27.6815, 85.3435, 'major', 1.24],
    [27.6842, 85.3388, 'severe', 1.88],
    [27.6846, 85.3381, 'major', 1.18],
    [27.6851, 85.3374, 'minor', 0.68],
    [27.6894, 85.3292, 'minor', 0.74],
    [27.6938, 85.3219, 'major', 1.31],
    [27.6949, 85.3186, 'minor', 0.64],
    [27.6956, 85.3155, 'severe', 1.94],
    [27.6991, 85.3134, 'minor', 0.69],
  ];

  const jolts: JoltEvent[] = basePoints.map(([lat, lng, severity, gForce], idx) => ({
    id: `demo-${now}-${idx}`,
    timestamp: startedAt + idx * 60_000 + (idx >= 2 && idx <= 4 ? -45_000 * (idx - 2) : 0),
    severity,
    gForce,
    speedKmh: 24 + (idx % 4) * 5,
    lat,
    lng,
  }));

  return {
    id: `NP-DEMO-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    startedAt,
    endedAt: now,
    distanceKm: 10.4,
    jolts,
    bill: calculateBill(jolts),
    routeLabel: 'Koteshwor → Tripureshwor (Demo)',
  };
}

export function DearSarkarApp({ onBack }: { onBack: () => void }) {
  const [rides, setRides] = useState<RideRecord[]>(() => loadRides());
  const [activeTab, setActiveTab] = useState<Tab>('ride');
  const [selectedRideId, setSelectedRideId] = useState<string | null>(() => {
    const initial = loadRides();
    return initial[0]?.id ?? null;
  });

  const handleRideFinished = useCallback((ride: RideRecord) => {
    setRides((prev) => {
      const next = [ride, ...prev];
      saveRides(next);
      return next;
    });
    setSelectedRideId(ride.id);
    setActiveTab('bill');
  }, []);

  const tracker = useRideTracker(handleRideFinished);

  const liveBill = useMemo(() => calculateBill(tracker.jolts), [tracker.jolts]);

  const selectedRide = useMemo(
    () => rides.find((r) => r.id === selectedRideId) ?? rides[0] ?? null,
    [rides, selectedRideId]
  );

  const allTimeStats = useMemo(() => {
    let totalAmount = 0;
    let totalJolts = 0;
    let totalKm = 0;
    const allJolts: JoltEvent[] = [];

    for (const r of rides) {
      totalAmount += r.bill.totalAmount;
      totalJolts += r.bill.totalJolts;
      totalKm += r.distanceKm;
      allJolts.push(...r.jolts);
    }

    return { totalAmount, totalJolts, totalKm, rideCount: rides.length, allJolts };
  }, [rides]);

  const handleLoadDemo = () => {
    const demo = createDemoRide();
    const next = [demo, ...rides];
    setRides(next);
    saveRides(next);
    setSelectedRideId(demo.id);
    setActiveTab('bill');
  };

  const handleDeleteRide = (id: string) => {
    const next = rides.filter((r) => r.id !== id);
    setRides(next);
    saveRides(next);
    if (selectedRideId === id) {
      setSelectedRideId(next[0]?.id ?? null);
    }
  };

  return (
    <div className="app-shell">
      <div className="dhaka-strip no-print" />

      <header className="topbar no-print">
        <div className="brand">
          <button
            className="icon-back-btn"
            onClick={onBack}
            title="Back to prabeshadhikari.web"
            aria-label="Back to prabeshadhikari.web"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="brand-crest" aria-hidden="true">
            <span className="crest-crimson" />
            <span className="crest-navy" />
          </div>
          <div>
            <div className="brand-title">Dear Sarkar</div>
            <div className="brand-sub">नेपाल सरकार · सडक खाल्डो बिल</div>
          </div>
        </div>
        {!tracker.isRiding && (
          <button
            className="btn-ghost"
            onClick={handleLoadDemo}
            title="Generate a sample Kathmandu ride"
          >
            Demo Ride
          </button>
        )}
      </header>

      <main className="main-content">
        {activeTab === 'ride' && (
          <section className="ride-section">
            <div className="hero-copy">
              <h1>Every pothole has a price.</h1>
              <p>
                You pay road tax. The road pays you back in jolts. Mount your phone or track any
                ride across Nepal.
              </p>
            </div>

            <div className={`ride-card ${tracker.isRiding ? 'riding' : ''}`}>
              <div className="ride-card-top">
                <span className={`status-pill ${tracker.isRiding ? 'live' : ''}`}>
                  <span className="pulse-dot" />
                  {tracker.isRiding ? 'Recording Jolts' : 'Ready to Ride'}
                </span>
                <span className="g-badge">
                  <Activity size={14} />
                  {tracker.liveGForce.toFixed(2)} g
                </span>
              </div>

              <div className="live-bill-display">
                <span className="live-bill-label">CURRENT BUMP BILL</span>
                <div className="live-bill-amount">{formatNPR(liveBill.totalAmount)}</div>
              </div>

              <div className="telemetry-grid">
                <div className="telemetry-item">
                  <span>Distance</span>
                  <strong>{tracker.distanceKm.toFixed(2)} km</strong>
                </div>
                <div className="telemetry-item">
                  <span>Jolts</span>
                  <strong>{tracker.jolts.length}</strong>
                </div>
                <div className="telemetry-item">
                  <span>Speed</span>
                  <strong>{tracker.speedKmh.toFixed(0)} km/h</strong>
                </div>
                <div className="telemetry-item">
                  <span>Time</span>
                  <strong>{formatDuration(tracker.elapsedMs)}</strong>
                </div>
              </div>

              {!tracker.isRiding ? (
                <button className="btn-start" onClick={tracker.startRide}>
                  <Play size={18} fill="currentColor" />
                  Start Ride
                </button>
              ) : (
                <div className="active-controls">
                  <button className="btn-stop" onClick={tracker.stopRide}>
                    <Square size={16} fill="currentColor" />
                    End Ride &amp; Generate Bill
                  </button>

                  <div className="manual-jolt-bar">
                    <span className="manual-label">
                      <Zap size={13} /> Log / Test Jolt (for desktop or manual tap):
                    </span>
                    <div className="manual-buttons">
                      <button
                        className="jolt-chip minor"
                        onClick={() => tracker.addManualJolt('minor')}
                      >
                        Minor (+रू10)
                      </button>
                      <button
                        className="jolt-chip major"
                        onClick={() => tracker.addManualJolt('major')}
                      >
                        Major (+रू50)
                      </button>
                      <button
                        className="jolt-chip severe"
                        onClick={() => tracker.addManualJolt('severe')}
                      >
                        Severe (+रू200)
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tracker.isRiding && (
                <div className="sensor-status-row">
                  <span>
                    <Navigation size={12} /> Motion: {tracker.motionStatus}
                  </span>
                  <span>
                    <MapPin size={12} /> GPS: {tracker.gpsStatus}
                  </span>
                </div>
              )}
            </div>

            {tracker.isRiding && tracker.jolts.length > 0 && (
              <div className="recent-jolts-card">
                <h3>Recent Jolts</h3>
                <ul>
                  {tracker.jolts.slice(0, 5).map((j) => (
                    <li key={j.id}>
                      <span className={`sev-tag ${j.severity}`}>{j.severity}</span>
                      <span>{j.gForce.toFixed(2)}g</span>
                      <span>{new Date(j.timestamp).toLocaleTimeString()}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {activeTab === 'bill' && (
          <BumpBillCard ride={selectedRide} onStartNewRide={() => setActiveTab('ride')} />
        )}

        {activeTab === 'history' && (
          <section className="history-section">
            <div className="alltime-card">
              <div className="alltime-eyebrow">ALL-TIME BILL · नेपाल</div>
              <div className="alltime-amount">{formatNPR(allTimeStats.totalAmount)}</div>
              <div className="alltime-meta">
                <span>{allTimeStats.rideCount} rides</span>
                <span>·</span>
                <span>{allTimeStats.totalJolts} jolts</span>
                <span>·</span>
                <span>{allTimeStats.totalKm.toFixed(1)} km</span>
              </div>
            </div>

            <PotholeMap jolts={allTimeStats.allJolts} />

            <div className="saved-rides-card">
              <div className="saved-header">
                <h3>Saved Rides</h3>
                <small>{rides.length} total</small>
              </div>

              {rides.length === 0 ? (
                <p className="muted-empty">No rides saved yet. Start a ride or load a Demo Ride.</p>
              ) : (
                <ul className="saved-list">
                  {rides.map((r) => (
                    <li key={r.id} className="saved-item">
                      <button
                        className="saved-item-btn"
                        onClick={() => {
                          setSelectedRideId(r.id);
                          setActiveTab('bill');
                        }}
                      >
                        <div>
                          <div className="saved-title">{r.routeLabel || `Ride ${r.id}`}</div>
                          <div className="saved-sub">
                            {new Date(r.startedAt).toLocaleDateString()} · {r.distanceKm.toFixed(1)}{' '}
                            km · {r.bill.totalJolts} jolts
                          </div>
                        </div>
                        <div className="saved-price">{formatNPR(r.bill.totalAmount)}</div>
                      </button>
                      <button
                        className="icon-delete"
                        aria-label="Delete ride"
                        onClick={() => handleDeleteRide(r.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}
      </main>

      <nav className="bottom-nav no-print" aria-label="Main navigation">
        <button
          className={`nav-btn ${activeTab === 'ride' ? 'active' : ''}`}
          onClick={() => setActiveTab('ride')}
        >
          <Activity size={19} />
          <span>Ride</span>
        </button>
        <button
          className={`nav-btn ${activeTab === 'bill' ? 'active' : ''}`}
          onClick={() => setActiveTab('bill')}
        >
          <FileText size={19} />
          <span>Bump Bill</span>
        </button>
        <button
          className={`nav-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={19} />
          <span>History &amp; Map</span>
        </button>
      </nav>
    </div>
  );
}
