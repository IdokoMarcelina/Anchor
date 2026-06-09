"use client";

import React, { useState, useEffect } from 'react';
import { useAnchor, RiskMode, VaultStrategy } from '@/context/AnchorStateContext';
import { useIsMobile } from '@/hooks/useMediaQuery';

export default function LiquidityPage() {
  const { wallet, position, addLiquidity, removeLiquidity } = useAnchor();
  const isMobile = useIsMobile();

  const [tickLower, setTickLower] = useState<string>('-887220');
  const [tickUpper, setTickUpper] = useState<string>('887220');
  const [wethAmt, setWethAmt] = useState<string>('5.0');
  const [usdcAmt, setUsdcAmt] = useState<string>('10000');

  const [useHookData, setUseHookData] = useState<boolean>(false);
  const [hMode, setHMode] = useState<RiskMode>(RiskMode.Balanced);
  const [hTarget, setHTarget] = useState<string>('500');
  const [hMinConf, setHMinConf] = useState<string>('70');
  const [hStrat, setHStrat] = useState<VaultStrategy>(VaultStrategy.Stable);
  const [encodedHex, setEncodedHex] = useState<string>('');

  useEffect(() => {
    if (!useHookData) {
      setEncodedHex('');
      return;
    }
    
    const padHex = (num: number, lengthBytes: number) => {
      const hex = num.toString(16);
      return hex.padStart(lengthBytes * 2, '0');
    };

    const targetBps = parseInt(hTarget) || 500;
    const minConf = parseInt(hMinConf) || 70;

    const part1 = padHex(hMode, 32);
    const part2 = padHex(targetBps, 32);
    const part3 = padHex(minConf, 32);
    const part4 = padHex(hStrat, 32);

    setEncodedHex('0x' + part1 + part2 + part3 + part4);
  }, [useHookData, hMode, hTarget, hMinConf, hStrat]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet.connected) return;

    const lower = parseInt(tickLower);
    const upper = parseInt(tickUpper);
    const weth = parseFloat(wethAmt);
    const usdc = parseFloat(usdcAmt);

    if (isNaN(lower) || isNaN(upper) || isNaN(weth) || isNaN(usdc)) return;
    if (lower >= upper) {
      alert('Lower tick must be strictly less than upper tick.');
      return;
    }

    const hookDataString = useHookData ? `${hMode}:${hTarget}:${hMinConf}:${hStrat}` : undefined;
    await addLiquidity(lower, upper, weth, usdc, hookDataString);
  };

  return (
    <div style={styles.container} className="animate-slide-in">
      {!wallet.connected ? (
        <div className="card" style={styles.notConnected}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5">
            <path d="M16 11V7a4 4 0 0 0-8 0v4M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z" />
          </svg>
          <h2 style={styles.title}>LP Builder Locked</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', maxWidth: '350px' }}>
            Please connect your wallet at the top of the page to deposit liquidity and provision customized hooks.
          </p>
        </div>
      ) : position.active ? (
        <div className="card" style={styles.activeCard}>
          <div className="card-header">
            <h2 className="card-title">Manage Active LP Position</h2>
            <span className="badge badge-low">Position Open</span>
          </div>
          
          <div style={styles.positionSum}>
            <div style={styles.sumRow}>
              <span>Active Pool:</span>
              <strong>MockWETH / MockUSDC (0.3% Fee)</strong>
            </div>
            <div style={styles.sumRow}>
              <span>Tick Range:</span>
              <strong>[{position.tickLower}, {position.tickUpper}]</strong>
            </div>
            <div style={styles.sumRow}>
              <span>Supplied Liquidity:</span>
              <strong>{position.liquidity.toLocaleString()} LP Units</strong>
            </div>
          </div>
          
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '24px' }}>
            To modify boundaries or test new hook configurations, you must withdraw your active deposits from the Uniswap v4 Pool.
          </p>

          <button onClick={removeLiquidity} className="btn btn-secondary" style={{ width: '100%' }}>
            Remove Liquidity & Claim Fees
          </button>
        </div>
      ) : (
        <div className="grid-2">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">Add concentrated LP</h2>
              <span className="badge badge-info">Uniswap v4</span>
            </div>

            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={isMobile ? styles.rowMobile : styles.row}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Min Tick boundary</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    value={tickLower}
                    onChange={(e) => setTickLower(e.target.value)}
                  />
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Max Tick boundary</label>
                  <input 
                    type="number" 
                    className="form-input" 
                    value={tickUpper}
                    onChange={(e) => setTickUpper(e.target.value)}
                  />
                </div>
              </div>

              <div style={isMobile ? styles.rowMobile : styles.row}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">MockWETH Deposit</label>
                  <input 
                    type="number" 
                    step="any"
                    min="0"
                    className="form-input" 
                    value={wethAmt}
                    onChange={(e) => setWethAmt(e.target.value)}
                  />
                  <span style={styles.balHelper}>Balance: {wallet.weth.toFixed(1)} WETH</span>
                </div>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">MockUSDC Deposit</label>
                  <input 
                    type="number" 
                    step="any"
                    min="0"
                    className="form-input" 
                    value={usdcAmt}
                    onChange={(e) => setUsdcAmt(e.target.value)}
                  />
                  <span style={styles.balHelper}>Balance: {wallet.usdc.toLocaleString()} USDC</span>
                </div>
              </div>

              <div style={styles.checkboxGroup}>
                <input 
                  type="checkbox" 
                  id="hookdata-toggle" 
                  checked={useHookData}
                  onChange={(e) => setUseHookData(e.target.checked)}
                  style={styles.checkbox}
                />
                <label htmlFor="hookdata-toggle" style={styles.checkboxLabel}>
                  Configure Profile directly in <strong>hookData</strong> (128-bytes)
                </label>
              </div>

              <button 
                type="submit" 
                className="btn btn-primary" 
                style={{ width: '100%', marginTop: '12px' }}
                disabled={wallet.weth < parseFloat(wethAmt) || wallet.usdc < parseFloat(usdcAmt)}
              >
                Supply concentrated LP
              </button>
            </form>
          </div>

          <div className="card" style={{ opacity: useHookData ? 1 : 0.6, transition: 'opacity 0.25s' }}>
            <div className="card-header">
              <h2 className="card-title">hookData Hex Encoder</h2>
              <span className="badge badge-medium">Solidity Abi</span>
            </div>
            
            <p style={{ color: 'var(--text-secondary)', marginBottom: '16px', fontSize: '0.85rem' }}>
              Enclosing a 128-byte encoded profile in the transaction allows Uniswap v4 to initialize your protection settings instantly.
            </p>

            <div className="form-group">
              <label className="form-label">Risk Mode</label>
              <select 
                className="form-select"
                value={hMode}
                onChange={(e) => setHMode(parseInt(e.target.value) as RiskMode)}
                disabled={!useHookData}
              >
                <option value={RiskMode.Safe}>Safe (Defends at Risk &ge; 40)</option>
                <option value={RiskMode.Balanced}>Balanced (Defends at Risk &ge; 60)</option>
                <option value={RiskMode.Aggressive}>Aggressive (Defends at Risk &ge; 80)</option>
              </select>
            </div>

            <div style={isMobile ? styles.rowMobile : styles.row}>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Profit Target (bps)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={hTarget}
                  onChange={(e) => setHTarget(e.target.value)}
                  disabled={!useHookData}
                />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Confidence Floor</label>
                <input 
                  type="number" 
                  min="0"
                  max="100"
                  className="form-input" 
                  value={hMinConf}
                  onChange={(e) => setHMinConf(e.target.value)}
                  disabled={!useHookData}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Vault Yield Strategy</label>
              <select 
                className="form-select"
                value={hStrat}
                onChange={(e) => setHStrat(parseInt(e.target.value) as VaultStrategy)}
                disabled={!useHookData}
              >
                <option value={VaultStrategy.Stable}>Stable (Held as USDC in Vault)</option>
                <option value={VaultStrategy.Growth}>Growth (Yield farming ERC-4626)</option>
                <option value={VaultStrategy.Recursive}>Recursive (Redeploy Liquidity in V2)</option>
              </select>
            </div>

            {useHookData && (
              <div style={styles.hexBox}>
                <span style={styles.hexLabel}>Encoded 128-byte hookData payload:</span>
                <div style={styles.hexText}>{encodedHex}</div>
              </div>
            )}
          </div>
        </div>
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
  activeCard: {
    maxWidth: '600px',
    margin: '0 auto',
    width: '100%',
    padding: '32px 24px',
    textAlign: 'center',
  },
  positionSum: {
    backgroundColor: 'var(--bg-base)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    margin: '20px 0 16px',
    textAlign: 'left',
  },
  sumRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.9rem',
    color: 'var(--text-secondary)',
    gap: '8px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  row: {
    display: 'flex',
    gap: '16px',
  },
  rowMobile: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0',
  },
  balHelper: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    marginTop: '2px',
    fontWeight: 500,
  },
  checkboxGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    margin: '8px 0',
  },
  checkbox: {
    width: '16px',
    height: '16px',
    cursor: 'pointer',
    flexShrink: 0,
  },
  checkboxLabel: {
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
  },
  hexBox: {
    marginTop: '16px',
    backgroundColor: 'var(--bg-code)',
    border: '1px solid var(--border-color)',
    borderRadius: '8px',
    padding: '12px',
  },
  hexLabel: {
    fontSize: '0.75rem',
    fontWeight: 700,
    color: 'var(--color-primary)',
    display: 'block',
    marginBottom: '6px',
  },
  hexText: {
    fontFamily: 'var(--font-mono)',
    fontSize: '0.7rem',
    color: 'var(--text-primary)',
    wordBreak: 'break-all',
    maxHeight: '110px',
    overflowY: 'auto',
    lineHeight: 1.4,
  },
};
