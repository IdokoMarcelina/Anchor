"use client";

import React, { useState } from 'react';
import { useAnchor, RiskMode } from '@/context/AnchorStateContext';
import { SENTRY_RSC } from '@/constants/abi';

export const SimulatorPanel: React.FC = () => {
  const { 
    wallet,
    position,
    profile,
    sentry,
    risk,
    logs,
    localSimulation,
    setLocalSimulation,
    reactiveSubscribed,
    reactiveSubscriberCount,
    pushRiskScore,
    clearLogs 
  } = useAnchor();

  const [score, setScore] = useState<number>(risk.score);
  const [confidence, setConfidence] = useState<number>(risk.confidence);

  const handlePush = async (e: React.FormEvent) => {
    e.preventDefault();
    await pushRiskScore(score, confidence);
  };

  const getThreshold = () => {
    if (profile.mode === RiskMode.Safe) return 40;
    if (profile.mode === RiskMode.Balanced) return 60;
    return 80;
  };

  const modeThreshold = getThreshold();

  return (
    <div style={styles.container}>
      <div className="card" style={styles.cardOverride}>
        <div className="card-header" style={styles.cardHeaderOverride}>
          <h3 className="card-title" style={styles.cardTitleOverride}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-primary)" strokeWidth="2.5">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
            AI On-Chain Relayer Trigger
          </h3>
          <span className="badge badge-medium">On-chain</span>
        </div>
        <p style={styles.desc}>
          Push a risk score directly to the RiskOracle contract on Unichain Sepolia. Only an authorised relayer wallet can submit scores.
        </p>

        <div style={styles.simToggleRow}>
          <label style={styles.simToggleLabel}>
            <input 
              type="checkbox"
              checked={localSimulation}
              onChange={(e) => setLocalSimulation(e.target.checked)}
              style={styles.checkbox}
            />
            Local Simulated LP Position Mode
          </label>
        </div>

        {!localSimulation && (
          <div style={styles.reactiveStatusBox}>
            <div style={styles.reactiveHeader}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase' }}>
                Reactive Network
              </span>
              <span className={`badge ${reactiveSubscribed ? 'badge-low' : 'badge-medium'}`} style={{ fontSize: '0.6rem' }}>
                {reactiveSubscribed ? 'Subscribed' : 'Not Subscribed'}
              </span>
            </div>
            <div style={styles.reactiveRow}>
              <span>Subscribers in pool:</span>
              <strong>{reactiveSubscriberCount}</strong>
            </div>
            <a
              href={`https://lasna.reactscan.net/address/${wallet.address}/contract/${SENTRY_RSC}?screen=transactions`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: '0.7rem', color: 'var(--color-primary)', textDecoration: 'underline' }}
            >
              SentryRSC on Reactscan ↗
            </a>
          </div>
        )}

        <form onSubmit={handlePush} style={styles.form}>
          <div className="form-group">
            <div style={styles.sliderLabelRow}>
              <span className="form-label">Divergence Risk</span>
              <strong style={{ color: score >= modeThreshold ? 'var(--color-danger)' : 'var(--text-primary)' }}>
                {score} / 100
              </strong>
            </div>
            <input 
              type="range" 
              min="0" 
              max="100" 
              className="slider"
              value={score}
              onChange={(e) => setScore(parseInt(e.target.value))}
              style={styles.slider}
            />
          </div>

          <div className="form-group">
            <div style={styles.sliderLabelRow}>
              <span className="form-label">Model Confidence</span>
              <strong>{confidence}%</strong>
            </div>
            <input 
              type="range" 
              min="0" 
              max="100" 
              className="slider"
              value={confidence}
              onChange={(e) => setConfidence(parseInt(e.target.value))}
              style={styles.slider}
            />
          </div>

          {position.active && sentry.subscribed ? (
            <div style={styles.triggerAlertBox}>
              <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                {score >= modeThreshold && confidence >= profile.minConfidence ? (
                  <span style={{ color: 'var(--color-danger)' }}>
                    ⚠️ CRITICAL: Will trigger auto-rebalance!
                  </span>
                ) : score >= modeThreshold ? (
                  <span style={{ color: 'var(--color-warning)' }}>
                    ℹ️ Risk is high, but confidence ({confidence}%) &lt; min ({profile.minConfidence}%). No trigger.
                  </span>
                ) : (
                  <span style={{ color: 'var(--color-success)' }}>
                    ✓ Risk is below threshold ({score} &lt; {modeThreshold}). Sentry stands by.
                  </span>
                )}
              </span>
            </div>
          ) : (
            <div style={styles.triggerAlertBox}>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                {!position.active ? 'No active LP position to protect.' : 'Activate Sentry on Dashboard to automate protection.'}
              </span>
            </div>
          )}

          <button 
            type="submit" 
            className="btn btn-secondary" 
            style={{ width: '100%' }}
          >
            Push Risk to Oracle
          </button>
        </form>
      </div>

      <div className="card" style={{ ...styles.cardOverride, flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <div className="card-header" style={styles.cardHeaderOverride}>
          <h3 className="card-title" style={styles.cardTitleOverride}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="4 17 10 11 4 5" />
              <line x1="12" y1="19" x2="20" y2="19" />
            </svg>
            On-Chain Event Stream
          </h3>
          <button onClick={clearLogs} style={styles.clearBtn} title="Clear Terminal Logs">
            Clear
          </button>
        </div>

        <div className="terminal" style={styles.terminalOverride}>
          {logs.length === 0 ? (
            <div style={styles.emptyTerminal}>
              <span>&gt; Terminal idle. Watching for on-chain events...</span>
            </div>
          ) : (
            logs.map((log) => {
              let logColor = '';
              if (log.type === 'success') logColor = 'terminal-success';
              else if (log.type === 'warn') logColor = 'terminal-warn';
              else if (log.type === 'error') logColor = 'terminal-danger';

              return (
                <div key={log.id} className="terminal-line">
                  <span className="terminal-time">[{log.timestamp.toLocaleTimeString()}]</span>
                  <span className={logColor}>&gt; {log.message}</span>
                  {log.txHash && (
                    <div style={styles.txText}>
                      TX: <span className="terminal-event">{log.txHash.slice(0, 20)}...</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: { display: 'flex', flexDirection: 'column', gap: '20px', height: '100%' },
  cardOverride: { padding: '16px', borderRadius: 'var(--radius-md)' },
  cardHeaderOverride: { marginBottom: '12px', paddingBottom: '8px' },
  cardTitleOverride: { fontSize: '1rem' },
  desc: { fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.4, marginBottom: '12px' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px' },
  sliderLabelRow: { display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', marginBottom: '2px' },
  slider: { accentColor: 'var(--color-primary)', cursor: 'pointer', width: '100%' },
  triggerAlertBox: {
    backgroundColor: 'var(--bg-base)', padding: '8px 12px', borderRadius: '6px',
    border: '1px solid var(--border-color)', textAlign: 'center',
  },
  clearBtn: {
    background: 'none', border: 'none', color: 'var(--text-muted)',
    fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600,
  },
  terminalOverride: { flexGrow: 1, minHeight: '200px', maxHeight: '350px' },
  emptyTerminal: { color: '#646072', fontStyle: 'italic' },
  txText: { fontSize: '0.75rem', color: '#646072', paddingLeft: '12px', marginTop: '2px' },
  reactiveStatusBox: {
    backgroundColor: 'var(--bg-base)', padding: '10px 12px', borderRadius: '6px',
    border: '1px solid var(--border-color)', marginBottom: '12px',
    display: 'flex', flexDirection: 'column', gap: '6px',
  },
  reactiveHeader: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
  },
  reactiveRow: {
    display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem',
  },
  simToggleRow: {
    backgroundColor: 'var(--bg-base)',
    padding: '8px 12px',
    borderRadius: '6px',
    border: '1px solid var(--border-color)',
    marginBottom: '12px',
  },
  simToggleLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.8rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    cursor: 'pointer',
  },
  checkbox: {
    width: '14px',
    height: '14px',
    cursor: 'pointer',
  },
};
