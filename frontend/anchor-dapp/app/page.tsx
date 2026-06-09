"use client";

import React, { useState } from 'react';
import { useAnchor } from '@/context/AnchorStateContext';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { HOOK_ADDRESS, VAULT_ADDRESS, ORACLE_ADDRESS, SENTRY_RSC } from '@/constants/addresses';

const CopyButton: React.FC<{ text: string }> = ({ text }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }).catch(() => {});
  };
  return (
    <button
      onClick={handleCopy}
      style={{
        background: 'none', border: 'none', cursor: 'pointer',
        color: 'var(--color-primary)', fontSize: '0.7rem', fontWeight: 600,
        padding: '0 4px', fontFamily: 'var(--font-mono)',
      }}
      title="Copy address"
    >
      {copied ? 'Copied!' : 'Copy'}
    </button>
  );
};

export default function OverviewPage() {
  const { wallet, mintTokens, connectWallet } = useAnchor();
  const isMobile = useIsMobile();

  const contracts = [
    { name: 'AnchorHook', desc: 'Uniswap v4 custom protection hook', addr: HOOK_ADDRESS },
    { name: 'ProtectionVault', desc: 'Secured LP profit deposit vault', addr: VAULT_ADDRESS },
    { name: 'RiskOracle', desc: 'On-chain AI divergence scoring', addr: ORACLE_ADDRESS },
    { name: 'SentryRSC', desc: 'Reactive Network guard automation', addr: SENTRY_RSC },
  ];

  return (
    <div style={styles.container} className="animate-slide-in">
      <section style={styles.hero}>
        <h1 style={{ ...styles.heroTitle, fontSize: 'var(--hero-font-size)' }}>Smart Liquidity Protection</h1>
        <p style={styles.heroText}>
          Anchor is an AI-powered LP protection system built on Uniswap v4 and Reactive Network that predicts 
          impermanent loss before it compounds, automatically adjusts liquidity exposure, and locks in profits 
          before gains disappear.
        </p>
        <div style={styles.heroButtons}>
          {!wallet.connected ? (
            <button onClick={connectWallet} className="btn btn-primary" style={styles.heroBtn}>
              Connect Wallet to Start
            </button>
          ) : (
            <div style={styles.connectedBadge}>
              <span style={styles.dot}></span> Connected to Unichain Sepolia
            </div>
          )}
        </div>
      </section>

      <section className="card" style={styles.loopCard}>
        <h2 style={styles.sectionTitle}>The Protection Loop</h2>
        <p style={styles.sectionSubtitle}>How the AI and Reactive Network defend your assets</p>
        
        <div style={isMobile ? styles.loopContainerMobile : styles.loopContainer}>
          <div style={styles.loopStep}>
            <div style={{ ...styles.stepNum, backgroundColor: 'var(--color-info)' }}>1</div>
            <h3 style={styles.stepTitle}>Observe & Predict</h3>
            <p style={styles.stepDesc}>
              Our off-chain AI model analyzes swap velocity, liquidity depth, and perp market funding rates to score pool divergence risk from 0 to 100.
            </p>
            <span style={{ ...styles.stepTag, color: 'var(--color-info)', backgroundColor: 'var(--color-info-glow)' }}>RiskOracle Contract</span>
          </div>

          <div className="loop-arrow">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </div>

          <div style={styles.loopStep}>
            <div style={{ ...styles.stepNum, backgroundColor: 'var(--color-warning)' }}>2</div>
            <h3 style={styles.stepTitle}>Defend</h3>
            <p style={styles.stepDesc}>
              The Reactive Network monitors the oracle. If the risk crosses your threshold, the Sentry contract automatically contracts your price boundaries.
            </p>
            <span style={{ ...styles.stepTag, color: 'var(--color-warning)', backgroundColor: 'var(--color-warning-glow)' }}>SentryRSC (Reactive)</span>
          </div>

          <div className="loop-arrow">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </div>

          <div style={styles.loopStep}>
            <div style={{ ...styles.stepNum, backgroundColor: 'var(--color-success)' }}>3</div>
            <h3 style={styles.stepTitle}>Secure</h3>
            <p style={styles.stepDesc}>
              Before rebalancing, Sentry triggers a profit sweep. Surplus trading fees are harvested and deposited directly into the Protection Vault, out of IL danger.
            </p>
            <span style={{ ...styles.stepTag, color: 'var(--color-success)', backgroundColor: 'var(--color-success-glow)' }}>ProtectionVault</span>
          </div>
        </div>
      </section>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
              Unichain Faucet
            </h2>
            <span className="badge badge-info">Testnet Only</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '20px', fontSize: '0.9rem' }}>
            Mint mock tokens to supply liquidity and test the automated range compression loop.
          </p>

          <div style={isMobile ? styles.faucetBalancesMobile : styles.faucetBalances}>
            <div style={styles.faucetPill}>
              <span style={styles.faucetSymbol}>MockWETH</span>
              <span style={styles.faucetAmount}>{wallet.connected ? `${wallet.weth.toFixed(1)} WETH` : '--'}</span>
            </div>
            <div style={styles.faucetPill}>
              <span style={styles.faucetSymbol}>MockUSDC</span>
              <span style={styles.faucetAmount}>{wallet.connected ? `${wallet.usdc.toLocaleString()} USDC` : '--'}</span>
            </div>
          </div>

          {wallet.connected ? (
            <button onClick={mintTokens} className="btn btn-primary" style={{ width: '100%' }}>
              Get Test Tokens (10 WETH & 20k USDC)
            </button>
          ) : (
            <button onClick={connectWallet} className="btn btn-secondary" style={{ width: '100%' }}>
              Connect Wallet to Mint
            </button>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              Deployed Contracts
            </h2>
          </div>
          
          <div style={styles.contractList}>
            {contracts.map((c) => (
              <div key={c.name} style={styles.contractItem}>
                <div>
                  <strong style={styles.contractName}>{c.name}</strong>
                  <div style={styles.contractSub}>{c.desc}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  <code style={styles.contractAddr}>{c.addr.slice(0, 6)}...{c.addr.slice(-4)}</code>
                  <CopyButton text={c.addr} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: { display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' },
  hero: {
    textAlign: 'center', padding: 'var(--hero-padding)',
    background: 'radial-gradient(circle at 50% 50%, var(--color-primary-glow) 0%, transparent 70%)',
    borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-card)',
  },
  heroTitle: { fontFamily: 'var(--font-display)', fontWeight: 800, marginBottom: '16px', color: 'var(--text-primary)' },
  heroText: { maxWidth: '800px', margin: '0 auto 24px', color: 'var(--text-secondary)', fontSize: '1.05rem', lineHeight: 1.6 },
  heroButtons: { display: 'flex', justifyContent: 'center', gap: '12px' },
  heroBtn: { padding: '12px 28px', fontSize: '1rem' },
  connectedBadge: {
    display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 16px',
    backgroundColor: 'var(--bg-base)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-full)', fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)',
  },
  dot: { width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--color-success)', display: 'inline-block' },
  loopCard: { padding: 'var(--section-card-padding)' },
  loopContainer: { display: 'flex', alignItems: 'center', gap: '16px' },
  loopContainerMobile: { display: 'flex', flexDirection: 'column', gap: '12px' },
  sectionTitle: { fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700, textAlign: 'center', marginBottom: '4px' },
  sectionSubtitle: { textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '32px' },
  loopStep: {
    flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
    padding: '16px', backgroundColor: 'var(--bg-base)', borderRadius: 'var(--radius-md)',
    border: '1px solid var(--border-color)', minHeight: '220px',
  },
  stepNum: {
    width: '32px', height: '32px', borderRadius: '50%', color: '#ffffff',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontWeight: 700, fontSize: '0.95rem', marginBottom: '12px',
  },
  stepTitle: { fontFamily: 'var(--font-display)', fontSize: '1.05rem', fontWeight: 600, marginBottom: '8px' },
  stepDesc: { fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '16px' },
  stepTag: { marginTop: 'auto', fontSize: '0.7rem', fontWeight: 700, padding: '4px 8px', borderRadius: '6px', textTransform: 'uppercase' },
  faucetBalances: { display: 'flex', gap: '12px', marginBottom: '20px' },
  faucetBalancesMobile: { display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' },
  faucetPill: {
    flex: 1, display: 'flex', flexDirection: 'column', padding: '12px',
    backgroundColor: 'var(--bg-base)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', gap: '4px',
  },
  faucetSymbol: { fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' },
  faucetAmount: { fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' },
  contractList: { display: 'flex', flexDirection: 'column', gap: '12px' },
  contractItem: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '8px 12px', backgroundColor: 'var(--bg-base)',
    border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', gap: '8px',
  },
  contractName: { fontSize: '0.85rem', color: 'var(--text-primary)' },
  contractSub: { fontSize: '0.7rem', color: 'var(--text-muted)' },
  contractAddr: { fontSize: '0.8rem', padding: '2px 6px' },
};
