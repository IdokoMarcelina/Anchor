"use client";

import React from 'react';
import { useAnchor } from '@/context/AnchorStateContext';
import { useIsMobile } from '@/hooks/useMediaQuery';

export const TickRangeChart: React.FC = () => {
  const { position } = useAnchor();
  const isMobile = useIsMobile();

  if (!position.active) {
    return (
      <div style={styles.placeholder}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M8 12h8M12 8v8" />
        </svg>
        <p style={styles.placeholderText}>No Active LP Position</p>
        <span style={styles.placeholderSub}>Provide liquidity in the "Provide LP" tab to activate price range tracking.</span>
      </div>
    );
  }

  const minRange = -50000;
  const maxRange = 50000;
  const totalRange = maxRange - minRange;

  const getPercent = (tick: number) => {
    const clamped = Math.max(minRange, Math.min(maxRange, tick));
    return ((clamped - minRange) / totalRange) * 100;
  };

  const lowerPct = getPercent(position.tickLower);
  const upperPct = getPercent(position.tickUpper);
  const currentPct = getPercent(position.entryTick);
  
  const isInside = position.entryTick >= position.tickLower && position.entryTick <= position.tickUpper;

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.label}>Liquidity Tick Distribution</span>
        <span style={{
          ...styles.status,
          backgroundColor: isInside ? 'var(--color-success-glow)' : 'var(--color-danger-glow)',
          color: isInside ? 'var(--color-success)' : 'var(--color-danger)',
        }}>
          {isInside ? '● Active Range' : '○ Out of Range'}
        </span>
      </div>

      <div style={styles.chartWrapper}>
        <svg width="100%" height={isMobile ? 100 : 120} style={styles.svg}>
          <line x1="0%" y1={isMobile ? 60 : 70} x2="100%" y2={isMobile ? 60 : 70} stroke="var(--border-color)" strokeWidth="2" strokeDasharray="4 4" />
          
          <rect x="5%" y={isMobile ? 58 : 68} width="90%" height="4" fill="var(--border-color)" rx="2" />

          <rect
            x={`${5 + (lowerPct * 0.9)}%`}
            y={isMobile ? 45 : 55}
            width={`${(upperPct - lowerPct) * 0.9}%`}
            height={isMobile ? 24 : 30}
            fill="var(--color-primary-glow)"
            stroke="var(--color-primary)"
            strokeWidth="2"
            rx="6"
            style={{ transition: 'all 0.5s cubic-bezier(0.4, 0, 0.2, 1)' }}
          />

          <line 
            x1={`${5 + (lowerPct * 0.9)}%`} 
            y1={isMobile ? 32 : 40} 
            x2={`${5 + (lowerPct * 0.9)}%`} 
            y2={isMobile ? 90 : 100} 
            stroke="var(--color-primary)" 
            strokeWidth="2" 
            style={{ transition: 'all 0.5s ease' }}
          />

          <line 
            x1={`${5 + (upperPct * 0.9)}%`} 
            y1={isMobile ? 32 : 40} 
            x2={`${5 + (upperPct * 0.9)}%`} 
            y2={isMobile ? 90 : 100} 
            stroke="var(--color-primary)" 
            strokeWidth="2"
            style={{ transition: 'all 0.5s ease' }}
          />

          <circle
            cx={`${5 + (currentPct * 0.9)}%`}
            cy={isMobile ? 60 : 70}
            r={isMobile ? 6 : 8}
            fill={isInside ? 'var(--color-success)' : 'var(--color-danger)'}
            stroke="#ffffff"
            strokeWidth="2"
            className="pulse-glow-indicator"
          />

          {!isMobile && (
            <>
              <text 
                x={`${5 + (lowerPct * 0.9)}%`} 
                y="24" 
                fill="var(--text-secondary)" 
                fontSize="10" 
                fontWeight="bold" 
                textAnchor="middle"
                style={{ transition: 'all 0.5s ease' }}
              >
                LOWER: {position.tickLower}
              </text>

              <text 
                x={`${5 + (upperPct * 0.9)}%`} 
                y="24" 
                fill="var(--text-secondary)" 
                fontSize="10" 
                fontWeight="bold" 
                textAnchor="middle"
                style={{ transition: 'all 0.5s ease' }}
              >
                UPPER: {position.tickUpper}
              </text>

              <text 
                x={`${5 + (currentPct * 0.9)}%`} 
                y={isMobile ? 95 : 110} 
                fill={isInside ? 'var(--color-success)' : 'var(--color-danger)'} 
                fontSize="11" 
                fontWeight="bold" 
                textAnchor="middle"
              >
                TICK: {position.entryTick}
              </text>
            </>
          )}
        </svg>
      </div>

      <div style={isMobile ? styles.footerMobile : styles.footer}>
        <div style={styles.stat}>
          <span style={styles.statLabel}>Range Width</span>
          <span style={styles.statVal}>{position.tickUpper - position.tickLower} ticks</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.statLabel}>Active Liquidity</span>
          <span style={styles.statVal}>{position.liquidity.toLocaleString()} Units</span>
        </div>
        <div style={styles.stat}>
          <span style={styles.statLabel}>Last Rebalanced</span>
          <span style={styles.statVal}>#{position.lastRebalanceBlock}</span>
        </div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  placeholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '40px 20px',
    border: '1px dashed var(--border-color)',
    borderRadius: 'var(--radius-md)',
    backgroundColor: 'var(--bg-base)',
    textAlign: 'center',
    minHeight: '200px',
  },
  placeholderText: {
    fontFamily: 'var(--font-display)',
    fontSize: '1.05rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    margin: '12px 0 4px',
  },
  placeholderSub: {
    fontSize: '0.85rem',
    color: 'var(--text-muted)',
    maxWidth: '280px',
  },
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    backgroundColor: 'var(--bg-base)',
    borderRadius: 'var(--radius-md)',
    padding: '16px',
    border: '1px solid var(--border-color)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  status: {
    fontSize: '0.75rem',
    fontWeight: 700,
    padding: '4px 10px',
    borderRadius: 'var(--radius-full)',
  },
  chartWrapper: {
    padding: '10px 0',
  },
  svg: {
    overflow: 'visible',
  },
  footer: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '12px',
    borderTop: '1px solid var(--border-color)',
    paddingTop: '12px',
    textAlign: 'center',
  },
  footerMobile: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    borderTop: '1px solid var(--border-color)',
    paddingTop: '12px',
  },
  stat: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
  },
  statLabel: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
  },
  statVal: {
    fontSize: '0.85rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
  },
};
