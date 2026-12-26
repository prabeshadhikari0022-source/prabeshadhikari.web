import { useState } from 'react';
import { Check, Copy, Mail, Printer } from 'lucide-react';
import {
  BAD_STRETCH_SURCHARGE,
  JOLT_RATES,
  NEPAL_OFFICES,
  buildMailtoUrl,
  buildOfficialReportText,
  formatDuration,
  formatNPR,
} from '../lib/billing';
import type { RideRecord } from '../types';

interface Props {
  ride: RideRecord | null;
  onStartNewRide: () => void;
}

export function BumpBillCard({ ride, onStartNewRide }: Props) {
  const [selectedOfficeEmail, setSelectedOfficeEmail] = useState(NEPAL_OFFICES[0].email);
  const [customEmail, setCustomEmail] = useState('');
  const [copied, setCopied] = useState(false);

  if (!ride) {
    return (
      <div className="empty-card">
        <div className="empty-badge">नेपाल सरकार · सडक खाल्डो बिल</div>
        <h2>No Bump Bill Yet</h2>
        <p>
          Start a ride on your bike or tap <strong>Demo Ride</strong> to generate an itemized Nepal
          Government pothole bill.
        </p>
        <button className="btn-primary" onClick={onStartNewRide}>
          Go to Ride Tracker
        </button>
      </div>
    );
  }

  const targetEmail = customEmail.trim() || selectedOfficeEmail;
  const durationStr = formatDuration(ride.endedAt - ride.startedAt);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildOfficialReportText(ride));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="bill-wrapper">
      <div className="bill-paper" id="printable-bill">
        <div className="dhaka-strip" />
        <div className="bill-header">
          <div>
            <p className="bill-eyebrow">DEAR SARKAR · नेपाल सरकार</p>
            <h2 className="bill-title">The Bump Bill</h2>
          </div>
          <span className="bill-stamp">OFFICIAL CLAIM</span>
        </div>

        <div className="bill-hero">
          <div className="bill-total">{formatNPR(ride.bill.totalAmount)}</div>
          <div className="bill-meta">
            <span>{ride.distanceKm.toFixed(2)} km</span>
            <span>·</span>
            <span>{ride.bill.totalJolts} jolts</span>
            <span>·</span>
            <span>{durationStr}</span>
          </div>
        </div>

        <div className="bill-divider" />

        <div className="bill-rows">
          <div className="bill-row">
            <div>
              <span className="row-dot severe" />
              <span>Severe impact</span>
              <small>
                {ride.bill.severeCount} × {formatNPR(JOLT_RATES.severe)}
              </small>
            </div>
            <strong>{formatNPR(ride.bill.severeAmount)}</strong>
          </div>

          <div className="bill-row">
            <div>
              <span className="row-dot major" />
              <span>Major impact</span>
              <small>
                {ride.bill.majorCount} × {formatNPR(JOLT_RATES.major)}
              </small>
            </div>
            <strong>{formatNPR(ride.bill.majorAmount)}</strong>
          </div>

          <div className="bill-row">
            <div>
              <span className="row-dot minor" />
              <span>Minor impact</span>
              <small>
                {ride.bill.minorCount} × {formatNPR(JOLT_RATES.minor)}
              </small>
            </div>
            <strong>{formatNPR(ride.bill.minorAmount)}</strong>
          </div>

          <div className="bill-row">
            <div>
              <span className="row-dot stretch" />
              <span>Bad-stretch surcharge</span>
              <small>
                {ride.bill.badStretchCount} × {formatNPR(BAD_STRETCH_SURCHARGE)}
              </small>
            </div>
            <strong>{formatNPR(ride.bill.badStretchAmount)}</strong>
          </div>
        </div>

        <div className="bill-divider" />

        <div className="bill-footer-meta">
          <span>Bill ID: {ride.id}</span>
          <span>{new Date(ride.startedAt).toLocaleDateString()}</span>
        </div>
      </div>

      <div className="bill-actions-card no-print">
        <label className="field-label" htmlFor="office-select">
          Send bill to Nepal Government Office
        </label>
        <select
          id="office-select"
          className="office-select"
          value={selectedOfficeEmail}
          onChange={(e) => setSelectedOfficeEmail(e.target.value)}
        >
          {NEPAL_OFFICES.map((office) => (
            <option key={office.id} value={office.email}>
              {office.name} ({office.email})
            </option>
          ))}
        </select>

        <input
          type="email"
          className="office-input"
          placeholder="Or enter municipality / ward email..."
          value={customEmail}
          onChange={(e) => setCustomEmail(e.target.value)}
        />

        <div className="action-grid">
          <a className="btn-primary" href={buildMailtoUrl(ride, targetEmail)}>
            <Mail size={16} />
            Email Bill
          </a>
          <button className="btn-secondary" onClick={handleCopy}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copied' : 'Copy Text'}
          </button>
          <button className="btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            Print / PDF
          </button>
        </div>
      </div>
    </div>
  );
}
