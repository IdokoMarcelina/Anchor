"use client";

import React, { useState, useEffect } from 'react';
import { useAnchor, RiskMode, VaultStrategy } from '@/context/AnchorStateContext';
import { useIsMobile } from '@/hooks/useMediaQuery';

type SaveStatus = 'idle' | 'saving' | 'success' | 'error';

export default function ProfilePage() {
  const { wallet, profile, updateProfile } = useAnchor();
  const isMobile = useIsMobile();

  const [mode, setMode] = useState<RiskMode>(profile.mode);
  const [targetBps, setTargetBps] = useState<string>(profile.profitTargetBps.toString());
  const [minConf, setMinConf] = useState<string>(profile.minConfidence.toString());
  const [strategy, setStrategy] = useState<VaultStrategy>(profile.vaultStrategy);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [savedSnapshot, setSavedSnapshot] = useState<typeof profile | null>(null);

  // Sync form when on-chain profile loads
  useEffect(() => {
    setMode(profile.mode);
    setTargetBps(profile.profitTargetBps.toString());
    setMinConf(profile.minConfidence.toString());
    setStrategy(profile.vaultStrategy);
  }, [profile.mode, profile.profitTargetBps, profile.minConfidence, profile.vaultStrategy]);

  // Auto-clear success/error after 4s
  useEffect(() => {
    if (saveStatus === 'success' || saveStatus === 'error') {
      const t = setTimeout(() => setSaveStatus('idle'), 4000);
      return () => clearTimeout(t);
    }
  }, [saveStatus]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet.connected) return;

    const bps = parseInt(targetBps);
    const conf = parseInt(minConf);

    if (isNaN(bps) || isNaN(conf)) return;
    if (bps < 0 || bps > 10000) {
      alert('Profit target must be between 0 and 10,000 basis points.');
      return;
    }
    if (conf < 0 || conf > 100) {
      alert('Confidence floor must be between 0 and 100%.');
      return;
    }

    setSaveStatus('saving');
    try {
      await updateProfile(mode, bps, conf, strategy);
      setSavedSnapshot({ mode, profitTargetBps: bps, minConfidence: conf, vaultStrategy: strategy });
      setSaveStatus('success');
    } catch {
      setSaveStatus('error');
    }
  };

  const modeLabels: Record<RiskMode, string> = {
    [RiskMode.Safe]: 'Safe',
    [RiskMode.Balanced]: 'Balanced',
    [RiskMode.Aggressive]: 'Aggressive',
  };

  const strategyLabels: Record<VaultStrategy, string> = {
    [VaultStrategy.Stable]: 'Stable',
    [VaultStrategy.Growth]: 'Growth',
    [VaultStrategy.Recursive]: 'Recursive',
  };

  return (
    <div style={styles.container} className="animate-slide-in">
      {!wallet.connected ? (
        <div className="card" style={styles.notConnected}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5">
            <path d="M16 11V7a4 4 0 0 0-8 0v4M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z" />
          </svg>
          <h2 style={styles.title}>Risk Configurator Locked</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', maxWidth: '350px' }}>
            Please connect your wallet at the top of the page to save custom risk thresholds and vault allocations on-chain.
          </p>
        </div>
      ) : (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Risk Profile Settings</h2>
              <span className="badge badge-info">setProfile()</span>
            </div>

            {/* ── Status Banner ── */}
            {saveStatus === 'success' && savedSnapshot && (
              <div style={styles.bannerSuccess}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <div>
                  <strong>Profile saved on-chain!</strong>
                  <div style={styles.bannerDetail}>
                    Mode: <strong>{modeLabels[savedSnapshot.mode]}</strong> · 
                    Target: <strong>{savedSnapshot.profitTargetBps} bps</strong> · 
                    Confidence: <strong>{savedSnapshot.minConfidence}%</strong> · 
                    Strategy: <strong>{strategyLabels[savedSnapshot.vaultStrategy]}</strong>
                  </div>
                </div>
              </div>
            )}

            {saveStatus === 'error' && (
              <div style={styles.bannerError}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <strong>Transaction failed. Check MetaMask and try again.</strong>
              </div>
            )}

            <form onSubmit={handleSubmit} style={styles.form}>
              <div className="form-group">
                <label className="form-label">Protection Risk Mode</label>
                <select
                  className="form-select"
                  value={mode}
                  onChange={(e) => setMode(parseInt(e.target.value) as RiskMode)}
                >
                  <option value={RiskMode.Safe}>Safe (Triggers rebalance at Risk ≥ 40)</option>
                  <option value={RiskMode.Balanced}>Balanced (Triggers rebalance at Risk ≥ 60)</option>
                  <option value={RiskMode.Aggressive}>Aggressive (Triggers rebalance at Risk ≥ 80)</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Profit Target (Basis Points)</label>
                <input
                  type="number"
                  min="0"
                  max="10000"
                  className="form-input"
                  value={targetBps}
                  onChange={(e) => setTargetBps(e.target.value)}
                />
                <span style={styles.helperText}>
                  100 bps = 1%. Remaining surplus is secured to Vault. (e.g. 500 bps = 5% fee target, sweeps 95% to Vault).
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">AI Oracle Confidence Floor (%)</label>
                <div style={isMobile ? styles.sliderGroupMobile : styles.sliderGroup}>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    className="slider"
                    value={minConf}
                    onChange={(e) => setMinConf(e.target.value)}
                    style={styles.slider}
                  />
                  <span style={styles.sliderVal}>{minConf}%</span>
                </div>
                <span style={styles.helperText}>
                  Minimum AI confidence required for SentryRSC to execute defense rebalances.
                </span>
              </div>

              <div className="form-group">
                <label className="form-label">Vault Yield Strategy</label>
                <select
                  className="form-select"
                  value={strategy}
                  onChange={(e) => setStrategy(parseInt(e.target.value) as VaultStrategy)}
                >
                  <option value={VaultStrategy.Stable}>Stable (Held as USDC in Vault)</option>
                  <option value={VaultStrategy.Growth}>Growth (Yield farming ERC-4626)</option>
                  <option value={VaultStrategy.Recursive}>Recursive (Redeploy Liquidity in V2)</option>
                </select>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%', marginTop: '16px', opacity: saveStatus === 'saving' ? 0.7 : 1 }}
                disabled={saveStatus === 'saving'}
              >
                {saveStatus === 'saving' ? 'Saving...' : 'Save Profile on AnchorHook'}
              </button>
            </form>
          </div>

          {/* ── Right card: current on-chain profile + explainer ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

            {/* Current saved profile */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Current On-Chain Profile</h2>
                <span className="badge badge-success">Live</span>
              </div>
              <div style={styles.profileGrid}>
                <div style={styles.profileStat}>
                  <span style={styles.profileLabel}>Risk Mode</span>
                  <span style={styles.profileValue}>{modeLabels[profile.mode]}</span>
                </div>
                <div style={styles.profileStat}>
                  <span style={styles.profileLabel}>Profit Target</span>
                  <span style={styles.profileValue}>{profile.profitTargetBps} bps</span>
                </div>
                <div style={styles.profileStat}>
                  <span style={styles.profileLabel}>Min Confidence</span>
                  <span style={styles.profileValue}>{profile.minConfidence}%</span>
                </div>
                <div style={styles.profileStat}>
                  <span style={styles.profileLabel}>Vault Strategy</span>
                  <span style={styles.profileValue}>{strategyLabels[profile.vaultStrategy]}</span>
                </div>
              </div>
            </div>

            {/* Explainer */}
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Settings Explainer</h2>
              </div>
              <div style={styles.explainerList}>
                <div style={styles.explainerItem}>
                  <h4 style={styles.explainerHeader}>How Risk Mode works</h4>
                  <p style={styles.explainerDesc}>
                    Risk modes dictate when SentryRSC reacts to oracle updates.
                    <strong> Safe Mode</strong> triggers quickly under low volatility (Risk Score ≥ 40).
                    <strong> Aggressive Mode</strong> allows maximum exposure, defending only during extreme market dumps (Risk Score ≥ 80).
                  </p>
                </div>
                <div style={styles.explainerItem}>
                  <h4 style={styles.explainerHeader}>Understanding Profit Target Bps</h4>
                  <p style={styles.explainerDesc}>
                    When trading fees are earned, the contract calculates if they cross this setting.
                    Fees below the target are left inside the pool or sent directly to your wallet.
                    Any surplus fees are instantly routed to the Protection Vault, locking them away from IL risk.
                  </p>
                </div>
                <div style={styles.explainerItem}>
                  <h4 style={styles.explainerHeader}>Vault Yield vs Stable strategies</h4>
                  <p style={styles.explainerDesc}>
                    <strong>Stable:</strong> Holds your profits as standard USDC inside the contract.{' '}
                    <strong>Growth:</strong> Enters your funds into a yield-generating ERC-4626 vault (e.g. Aave/Compound) to accrue extra interest while secured.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: { display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' },
  notConnected: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', padding: '80px 24px', textAlign: 'center',
  },
  title: { fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700, margin: '16px 0 8px' },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  helperText: { fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', lineHeight: 1.4 },
  sliderGroup: { display: 'flex', alignItems: 'center', gap: '16px' },
  sliderGroupMobile: { display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'stretch' },
  slider: { flexGrow: 1, accentColor: 'var(--color-primary)', cursor: 'pointer', width: '100%' },
  sliderVal: { fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 700, width: '45px', textAlign: 'right' },
  bannerSuccess: {
    display: 'flex', alignItems: 'flex-start', gap: '10px',
    padding: '12px 16px', marginBottom: '16px',
    backgroundColor: 'var(--color-success-glow)', border: '1px solid var(--color-success)',
    borderRadius: 'var(--radius-md)', color: 'var(--color-success)', fontSize: '0.875rem',
  },
  bannerError: {
    display: 'flex', alignItems: 'center', gap: '10px',
    padding: '12px 16px', marginBottom: '16px',
    backgroundColor: 'var(--color-error-glow, rgba(239,68,68,0.1))', border: '1px solid var(--color-error, #ef4444)',
    borderRadius: 'var(--radius-md)', color: 'var(--color-error, #ef4444)', fontSize: '0.875rem',
  },
  bannerDetail: { fontSize: '0.8rem', marginTop: '4px', opacity: 0.85 },
  profileGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' },
  profileStat: {
    display: 'flex', flexDirection: 'column', gap: '4px',
    padding: '12px', backgroundColor: 'var(--bg-base)',
    border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)',
  },
  profileLabel: { fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' },
  profileValue: { fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-display)' },
  explainerList: { display: 'flex', flexDirection: 'column', gap: '20px' },
  explainerItem: { borderLeft: '3px solid var(--color-primary)', paddingLeft: '14px' },
  explainerHeader: { fontFamily: 'var(--font-display)', fontSize: '0.95rem', fontWeight: 700, marginBottom: '4px', color: 'var(--text-primary)' },
  explainerDesc: { fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 },
};