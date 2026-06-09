"use client";

import React, { useState, useEffect } from 'react';
import { AnchorStateProvider, useAnchor } from '@/context/AnchorStateContext';
import { Navbar } from '@/components/Navbar';
import { SimulatorPanel } from '@/components/SimulatorPanel';
import { useIsMobile } from '@/hooks/useMediaQuery';

function AppFrame({ children }: { children: React.ReactNode }) {
  const [darkMode, setDarkMode] = useState<boolean>(true);
  const [sidebarVisible, setSidebarVisible] = useState<boolean>(false);
  const { txPending, txMessage } = useAnchor();
  const isMobile = useIsMobile();

  // Handle dark mode side effect
  useEffect(() => {
    if (darkMode) {
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [darkMode]);

  // Insert keyframes dynamically if running in browser
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const styleSheet = document.styleSheets[0] || document.head.appendChild(document.createElement('style')).sheet;
      try {
        styleSheet.insertRule(`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `, styleSheet.cssRules.length);
      } catch (e) {
        // Fallback or ignore
      }
    }
  }, []);

  return (
    <>
      <Navbar 
        darkMode={darkMode} 
        setDarkMode={setDarkMode} 
      />

      <main className="app-container has-sidebar">
        {/* Left Area - Active Page Tab Content */}
        <section style={styles.mainContent}>
          {isMobile && (
            <button 
              onClick={() => setSidebarVisible(!sidebarVisible)} 
              style={styles.sidebarToggle}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
              {sidebarVisible ? 'Hide Simulator' : 'Show Simulator'}
            </button>
          )}
          {children}
        </section>

        {/* Right Area - Developer Simulator Side panel */}
        <aside style={{ ...styles.sidebar, display: isMobile ? (sidebarVisible ? 'flex' : 'none') : 'flex' }}>
          {isMobile && (
            <button 
              onClick={() => setSidebarVisible(false)} 
              style={styles.sidebarClose}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          )}
          <SimulatorPanel />
        </aside>
      </main>

      <footer style={styles.footer}>
        <div style={styles.footerBrand}>
          <span style={styles.brandTitle}>ANCHOR</span>
          <span style={styles.brandSubtitle}>Observe • Predict • Defend • Secure</span>
        </div>
        <div style={styles.footerCredits}>
          Built for Unichain Sepolia and Reactive Network Testnet
        </div>
      </footer>

      {/* Transaction Pending Loading Modal */}
      {txPending && (
        <div style={styles.txOverlay}>
          <div style={styles.txCard}>
            <div style={styles.spinner}></div>
            <h3 style={styles.txTitle}>Broadcasting Transaction</h3>
            <p style={styles.txMessage}>{txMessage}</p>
            <span style={styles.txSub}>Simulating on-chain block mining on Unichain Sepolia...</span>
          </div>
        </div>
      )}
    </>
  );
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <AnchorStateProvider>
      <AppFrame>
        {children}
      </AppFrame>
    </AnchorStateProvider>
  );
};

const styles: Record<string, React.CSSProperties> = {
  mainContent: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
  },
  sidebarToggle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    width: '100%',
    padding: '10px 16px',
    marginBottom: '12px',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    color: 'var(--color-primary)',
    fontFamily: 'var(--font-display)',
    fontSize: '0.85rem',
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  sidebarClose: {
    position: 'absolute',
    top: '8px',
    right: '8px',
    background: 'var(--bg-base)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-muted)',
    width: '32px',
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    zIndex: 10,
  },
  footer: {
    marginTop: 'auto',
    padding: '24px 16px',
    backgroundColor: 'var(--bg-card)',
    borderTop: '1px solid var(--border-color)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
    textAlign: 'center',
    paddingLeft: 'max(16px, env(safe-area-inset-left))',
    paddingRight: 'max(16px, env(safe-area-inset-right))',
  },
  footerBrand: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  brandTitle: {
    fontFamily: 'var(--font-display)',
    fontWeight: 800,
    fontSize: '1rem',
    letterSpacing: '0.1em',
    color: 'var(--text-primary)',
  },
  brandSubtitle: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    letterSpacing: '0.05em',
  },
  footerCredits: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
  },
  txOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(5, 5, 8, 0.85)',
    zIndex: 1000,
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    backdropFilter: 'blur(4px)',
  },
  txCard: {
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-lg)',
    padding: '32px 24px',
    width: '90%',
    maxWidth: '400px',
    textAlign: 'center',
    boxShadow: 'var(--shadow-lg), var(--shadow-glow)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  spinner: {
    width: '48px',
    height: '48px',
    border: '4px solid var(--border-color)',
    borderTop: '4px solid var(--color-primary)',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    marginBottom: '20px',
  },
  txTitle: {
    fontFamily: 'var(--font-display)',
    fontSize: '1.25rem',
    fontWeight: 700,
    marginBottom: '8px',
  },
  txMessage: {
    fontSize: '0.9rem',
    color: 'var(--text-secondary)',
    marginBottom: '12px',
  },
  txSub: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
  },
};
