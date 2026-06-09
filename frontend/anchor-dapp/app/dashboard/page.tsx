"use client";

import React, { useState } from 'react';
import { useAnchor, RiskModeNames, VaultStrategyNames } from '@/context/AnchorStateContext';
import { TickRangeChart } from '@/components/TickRangeChart';
import { SENTRY_RSC } from '@/constants/abi';
import { useIsMobile } from '@/hooks/useMediaQuery';

export default function DashboardPage() {
  const {
    wallet,
    position,
    profile,
    risk,
    vault,
    sentry,
    pendingFeesUsdc,
    localSimulation,
    reactiveSubscribed,
    reactiveSubscriberCount,
    claimProfit,
    withdrawVault,
    toggleSentry,
    triggerManualFeeAccrual
  } = useAnchor();
  const isMobile = useIsMobile();

  const [withdrawAmt, setWithdrawAmt] = useState<string>('');

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(withdrawAmt);
    if (isNaN(val) || val <= 0) return;
    await withdrawVault(val);
    setWithdrawAmt('');
  };

  const getRiskDetails = (score: number) => {
    if (score < 40) return { label: 'Low', badge: 'badge-low', color: 'var(--color-success)' };
    if (score < 60) return { label: 'Moderate', badge: 'badge-medium', color: 'var(--color-warning)' };
    if (score < 80) return { label: 'High', badge: 'badge-high', color: 'var(--color-orange)' };
    return { label: 'Critical / Extreme', badge: 'badge-critical', color: 'var(--color-danger)' };
  };

  const riskDetails = getRiskDetails(risk.score);
  
  const targetPct = profile.profitTargetBps / 100;
  const sweepPct = 100 - targetPct;

  const currentStrategyName = VaultStrategyNames[profile.vaultStrategy];

  return (
    <div style={styles.container} className="animate-slide-in">
      {!wallet.connected ? (
        <div className="card" style={styles.notConnected}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5">
            <path d="M16 11V7a4 4 0 0 0-8 0v4M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z" />
          </svg>
          <h2 style={styles.title}>Console Dashboard Locked</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', maxWidth: '350px' }}>
            Please connect your wallet at the top of the page to unlock real-time LP metrics, vault balances, and risk signals.
          </p>
        </div>
      ) : (
        <>
          <div className="grid-3">
            <div className="card">
              <div className="card-header">
                <span className="form-label">Divergence Risk Oracle</span>
                <span className={`badge ${riskDetails.badge}`}>
                  {riskDetails.label}
                </span>
              </div>
              <div style={styles.gaugeContainer}>
                <div style={{ ...styles.gaugeValue, color: riskDetails.color }}>
                  {risk.score}
                  <span style={styles.gaugeUnit}>/100</span>
                </div>
                <div style={styles.gaugeBarBackground}>
                  <div style={{ 
                    ...styles.gaugeBarFill, 
                    width: `${risk.score}%`, 
                    backgroundColor: riskDetails.color 
                  }}></div>
                </div>
              </div>
              <div style={styles.gaugeMeta}>
                <div style={styles.metaRow}>
                  <span>AI Confidence:</span>
                  <strong>{risk.confidence}%</strong>
                </div>
                <div style={styles.metaRow}>
                  <span>Last Updated:</span>
                  <span>{risk.updatedAt.toLocaleTimeString()}</span>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="form-label">Vault Assets Secured</span>
                <span className="badge badge-info">{currentStrategyName} Strategy</span>
              </div>
              <div style={styles.vaultValueContainer}>
                <div style={styles.vaultTotalUsd}>
                  ${vault.totalSecuredUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  <span style={styles.vaultTotalUsdLabel}>USD SECURED</span>
                </div>
              </div>
              <div style={styles.vaultBreakdown}>
                <div style={styles.metaRow}>
                  <span>Stable Vault Balance:</span>
                  <strong>{vault.stableBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} USDC</strong>
                </div>
                <div style={styles.metaRow}>
                  <span>Growth Vault Shares:</span>
                  <strong>{vault.growthShares.toFixed(2)} Shares</strong>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <span className="form-label">Sentry Guard Automation</span>
                <span className={`badge ${sentry.subscribed ? 'badge-low' : 'badge-critical'}`}>
                  {sentry.subscribed ? 'ACTIVE' : 'INACTIVE'}
                </span>
              </div>
              <p style={{ ...styles.sentryDesc, color: 'var(--text-secondary)' }}>
                {sentry.subscribed 
                  ? `Sentry is active on Unichain Sepolia. It monitors the Risk Oracle and automatically rebalances your range if risk crosses ${RiskModeNames[profile.mode]} threshold.` 
                  : 'Range rebalancing and profit sweep automation is currently offline. Your LP range remains static during risk updates.'
                }
              </p>
              {!localSimulation && (
                <div style={styles.reactiveMeta}>
                  <div style={styles.reactiveRow}>
                    <span>Reactive Network Status:</span>
                    <strong>{reactiveSubscribed ? 'Subscribed' : 'Not subscribed'}</strong>
                  </div>
                  <div style={styles.reactiveRow}>
                    <span>Pool Subscribers:</span>
                    <strong>{reactiveSubscriberCount}</strong>
                  </div>
                  <a
                    href={`https://lasna.reactscan.net/address/${wallet.address}/contract/${SENTRY_RSC}?screen=transactions`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontSize: '0.75rem', color: 'var(--color-primary)', textDecoration: 'underline', textAlign: 'center', display: 'block', marginTop: '4px' }}
                  >
                    SentryRSC on Reactscan ↗
                  </a>
                </div>
              )}
              <button 
                onClick={(e) => { e.preventDefault(); toggleSentry(); }} 
                className={`btn ${sentry.subscribed ? 'btn-secondary' : 'btn-primary'}`}
                style={{ width: '100%', marginTop: '12px' }}
              >
                {sentry.subscribed ? 'Deactivate Sentry' : 'Activate Sentry'}
              </button>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h2 className="card-title">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
                Uniswap v4 LP Position Summary
              </h2>
              {position.active && (
                <button onClick={triggerManualFeeAccrual} className="btn btn-secondary" style={styles.tradeBtn} title="Generate mock trading volume to accrue swap fees">
                  ⚡ Trigger Swap Trade
                </button>
              )}
            </div>
            <TickRangeChart />
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Profit Harvester</h2>
                <span className="badge badge-info">LP Sweeper</span>
              </div>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.9rem' }}>
                Accumulated trading fees can be harvested at any time. Sweeps fee profits into the Protection Vault.
              </p>
              
              <div style={isMobile ? styles.feeStatsMobile : styles.feeStats}>
                <div style={styles.feeStatBox}>
                  <span style={styles.feeLabel}>Accrued Pool Fees</span>
                  <strong style={styles.feeVal}>${pendingFeesUsdc.toFixed(2)} USDC</strong>
                </div>
                <div style={styles.feeDivider}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </div>
                <div style={styles.feeStatBox}>
                  <span style={styles.feeLabel}>Harvester Split</span>
                  <div style={styles.feeSplitDetail}>
                    <span style={{ color: 'var(--color-success)' }}>{sweepPct.toFixed(1)}% Vault</span>
                    <span style={{ color: 'var(--text-muted)' }}>|</span>
                    <span style={{ color: 'var(--color-primary)' }}>{targetPct.toFixed(1)}% Wallet</span>
                  </div>
                </div>
              </div>

              <div style={styles.sweepEst}>
                <div style={styles.estRow}>
                  <span>To Vault Strategy ({currentStrategyName}):</span>
                  <strong>${((pendingFeesUsdc * sweepPct) / 100).toFixed(2)} USDC</strong>
                </div>
                <div style={styles.estRow}>
                  <span>To Wallet:</span>
                  <strong>${((pendingFeesUsdc * targetPct) / 100).toFixed(2)} USDC</strong>
                </div>
              </div>

              <button 
                onClick={claimProfit} 
                className="btn btn-primary" 
                style={{ width: '100%', marginTop: '16px' }}
                disabled={!position.active || pendingFeesUsdc <= 0}
              >
                Sweep Surplus to Vault
              </button>
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">Withdraw Secured Funds</h2>
                <span className="badge badge-low">Instant Release</span>
              </div>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.9rem' }}>
                Withdraw assets from the Protection Vault back to your active wallet address. There are no lock-up periods.
              </p>
              
              <form onSubmit={handleWithdraw} style={styles.withdrawForm}>
                <div className="form-group">
                  <label className="form-label">Amount (USDC)</label>
                  <div style={styles.inputBtnGroup}>
                    <input 
                      type="number" 
                      step="any"
                      min="0"
                      className="form-input" 
                      style={{ flexGrow: 1, minWidth: 0 }}
                      placeholder="0.00"
                      value={withdrawAmt}
                      onChange={(e) => setWithdrawAmt(e.target.value)}
                    />
                    <button 
                      type="button" 
                      className="btn btn-secondary" 
                      style={styles.maxBtn}
                      onClick={() => setWithdrawAmt(vault.totalSecuredUsd.toFixed(2))}
                    >
                      MAX
                    </button>
                  </div>
                </div>
                
                <div style={styles.withdrawMeta}>
                  <span>Available Balance:</span>
                  <strong>${vault.totalSecuredUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })} USDC</strong>
                </div>

                <button 
                  type="submit" 
                  className="btn btn-secondary" 
                  style={{ width: '100%', marginTop: '12px' }}
                  disabled={vault.totalSecuredUsd <= 0 || !withdrawAmt}
                >
                  Withdraw to Wallet
                </button>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--section-gap)',
  },
  notConnected: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '80px 24px',
    textAlign: 'center',
  },
  title: {
    fontFamily: 'var(--font-display)',
    fontSize: '1.4rem',
    fontWeight: 700,
    margin: '16px 0 8px',
  },
  gaugeContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
    margin: '12px 0 16px',
  },
  gaugeValue: {
    fontFamily: 'var(--font-display)',
    fontSize: '2.5rem',
    fontWeight: 800,
    lineHeight: 1,
    display: 'flex',
    alignItems: 'baseline',
  },
  gaugeUnit: {
    fontSize: '1rem',
    color: 'var(--text-muted)',
    marginLeft: '2px',
  },
  gaugeBarBackground: {
    width: '100%',
    height: '6px',
    backgroundColor: 'var(--border-color)',
    borderRadius: 'var(--radius-full)',
    overflow: 'hidden',
  },
  gaugeBarFill: {
    height: '100%',
    borderRadius: 'var(--radius-full)',
    transition: 'width 0.5s ease',
  },
  gaugeMeta: {
    borderTop: '1px solid var(--border-color)',
    paddingTop: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  metaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.85rem',
  },
  vaultValueContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    margin: '16px 0 20px',
  },
  vaultTotalUsd: {
    fontFamily: 'var(--font-display)',
    fontSize: '1.8rem',
    fontWeight: 800,
    textAlign: 'center',
    color: 'var(--color-success)',
    display: 'flex',
    flexDirection: 'column',
  },
  vaultTotalUsdLabel: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    letterSpacing: '0.05em',
    marginTop: '4px',
  },
  vaultBreakdown: {
    borderTop: '1px solid var(--border-color)',
    paddingTop: '12px',
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  sentryDesc: {
    fontSize: '0.85rem',
    lineHeight: 1.5,
    margin: '12px 0 24px',
  },
  tradeBtn: {
    padding: '6px 12px',
    fontSize: '0.8rem',
  },
  feeStats: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'var(--bg-base)',
    padding: '12px',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-color)',
    marginBottom: '16px',
  },
  feeStatsMobile: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    backgroundColor: 'var(--bg-base)',
    padding: '12px',
    borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-color)',
    marginBottom: '16px',
  },
  feeStatBox: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '2px',
  },
  feeLabel: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
  },
  feeVal: {
    fontSize: '1.1rem',
    fontWeight: 800,
    color: 'var(--color-success)',
  },
  feeDivider: {
    color: 'var(--text-muted)',
    padding: '0 8px',
  },
  feeSplitDetail: {
    display: 'flex',
    gap: '6px',
    fontSize: '0.8rem',
    fontWeight: 700,
  },
  sweepEst: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    padding: '0 4px',
  },
  estRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
  },
  withdrawForm: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  inputBtnGroup: {
    display: 'flex',
    gap: '8px',
  },
  maxBtn: {
    padding: '0 12px',
    fontSize: '0.8rem',
  },
  withdrawMeta: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    marginTop: '8px',
  },
  reactiveMeta: {
    backgroundColor: 'var(--bg-base)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    padding: '8px 12px',
    margin: '12px 0',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  reactiveRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.8rem',
  },
};
