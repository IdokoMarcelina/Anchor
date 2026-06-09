"use client";

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAnchor } from '@/context/AnchorStateContext';
import { useIsMobile } from '@/hooks/useMediaQuery';

interface NavbarProps {
  darkMode: boolean;
  setDarkMode: (dark: boolean) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ darkMode, setDarkMode }) => {
  const isMobile = useIsMobile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { wallet, connectWallet, disconnectWallet } = useAnchor();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleTheme = () => setDarkMode(!darkMode);

  const getActiveTab = () => {
    if (pathname === '/') return 'overview';
    if (pathname === '/dashboard') return 'dashboard';
    if (pathname === '/liquidity') return 'liquidity';
    if (pathname === '/profile') return 'profile';
    return 'overview';
  };

  const activeTab = getActiveTab();

  const tabs = [
    { id: 'overview', label: 'Overview', path: '/' },
    { id: 'dashboard', label: 'Dashboard', path: '/dashboard' },
    { id: 'liquidity', label: 'LP Builder', path: '/liquidity' },
    { id: 'profile', label: 'Risk Profile', path: '/profile' },
  ];

  const formatAddress = (addr: string) => {
    if (!addr) return '';
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  const handleDisconnect = () => {
    disconnectWallet();
    setDropdownOpen(false);
  };

  const handleCopyAddress = () => {
    if (wallet.address) {
      navigator.clipboard.writeText(wallet.address);
    }
  };

  return (
    <header style={{ ...styles.header, padding: 'var(--nav-padding)' }}>
      <div style={styles.logoContainer} onClick={() => setMenuOpen(false)}>
        <Link href="/" style={{ display: 'flex', alignItems: 'center' }}>
          <img
            src="/anchor-logo.png"
            alt="Anchor Logo"
            style={isMobile ? styles.logoMobile : styles.logo}
            onError={(e) => { (e.target as HTMLImageElement).src = '/anchorlogo.png'; }}
          />
        </Link>
      </div>

      {isMobile ? (
        <>
          <div style={styles.mobileActions}>
            <button onClick={toggleTheme} style={styles.themeToggle} title="Toggle Theme">
              {darkMode ? <SunIcon /> : <MoonIcon />}
            </button>
            <button onClick={() => setMenuOpen(!menuOpen)} style={styles.hamburger} title="Menu">
              {menuOpen ? <CloseIcon /> : <HamburgerIcon />}
            </button>
          </div>

          {menuOpen && (
            <div style={styles.mobileMenu}>
              {tabs.map((tab) => (
                <Link
                  key={tab.id}
                  href={tab.path}
                  onClick={() => setMenuOpen(false)}
                  style={{
                    ...styles.mobileNavButton,
                    color: activeTab === tab.id ? 'var(--color-primary)' : 'var(--text-secondary)',
                    fontWeight: activeTab === tab.id ? '700' : '500',
                    textDecoration: 'none',
                  }}
                >
                  {tab.label}
                </Link>
              ))}
              <div style={styles.mobileMenuDivider} />
              <div style={styles.mobileConnectWrapper}>
                {wallet.connected ? (
                  <button onClick={() => setDropdownOpen(!dropdownOpen)} style={styles.mobileDisconnectBtn}>
                    <span style={styles.connectedDot} />
                    {formatAddress(wallet.address)}
                    <span style={styles.chevron}>▾</span>
                  </button>
                ) : (
                  <button onClick={connectWallet} className="btn btn-primary" style={{ width: '100%' }}>
                    Connect Wallet
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <nav style={styles.nav}>
            {tabs.map((tab) => (
              <Link
                key={tab.id}
                href={tab.path}
                style={{
                  ...styles.navButton,
                  color: activeTab === tab.id ? 'var(--color-primary)' : 'var(--text-secondary)',
                  borderBottom: activeTab === tab.id ? '2px solid var(--color-primary)' : '2px solid transparent',
                  fontWeight: activeTab === tab.id ? '700' : '500',
                  textDecoration: 'none',
                  display: 'inline-block',
                }}
              >
                {tab.label}
              </Link>
            ))}
          </nav>

          <div style={styles.actions}>
            <button onClick={toggleTheme} style={styles.themeToggle} title="Toggle Theme">
              {darkMode ? <SunIcon size={20} /> : <MoonIcon size={20} />}
            </button>

            {wallet.connected ? (
              <div ref={dropdownRef} style={{ position: 'relative' }}>
                <button onClick={() => setDropdownOpen(!dropdownOpen)} style={styles.walletPill}>
                  <div style={styles.balances}>
                    <span style={styles.connectedDot} />
                    <span>{formatAddress(wallet.address)}</span>
                  </div>
                  <div style={styles.walletAddr}>
                    {wallet.usdc.toLocaleString()} USDC
                  </div>
                </button>

                {dropdownOpen && (
                  <div style={styles.dropdown}>
                    <div style={styles.dropdownHeader}>
                      <span style={styles.dropdownLabel}>Connected</span>
                      <span style={styles.connectedDot} />
                    </div>
                    <div style={styles.dropdownAddress}>{wallet.address}</div>
                    <button onClick={handleCopyAddress} style={styles.dropdownItem}>
                      <CopyIcon />
                      Copy Address
                    </button>
                    <div style={styles.dropdownDivider} />
                    <button onClick={handleDisconnect} style={styles.dropdownItem}>
                      <DisconnectIcon />
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button onClick={connectWallet} className="btn btn-primary" style={styles.connectBtn}>
                <WalletIcon />
                Connect Wallet
              </button>
            )}
          </div>
        </>
      )}
    </header>
  );
};

// ── Icon helpers ──────────────────────────────────────────────────────────────

const SunIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </svg>
);

const MoonIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
  </svg>
);

const CloseIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

const HamburgerIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M3 12h18M3 6h18M3 18h18" />
  </svg>
);

const WalletIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 6 }}>
    <path d="M21 12V7H5a2 2 0 0 1 2-2h14V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
    <path d="M21 9v6H11V9h10z" />
  </svg>
);

const CopyIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);

const DisconnectIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

// ── Styles ────────────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 'var(--nav-padding)',
    backgroundColor: 'var(--bg-card)',
    borderBottom: '1px solid var(--border-color)',
    position: 'sticky',
    top: 0,
    zIndex: 100,
    backdropFilter: 'blur(12px)',
    transition: 'background-color 0.3s ease, border-color 0.3s ease',
    flexWrap: 'wrap',
  },
  logoContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    cursor: 'pointer',
  },
  logo: { height: '98px', width: 'auto', objectFit: 'contain' },
  logoMobile: { height: '56px', width: 'auto', objectFit: 'contain' },
  nav: { display: 'flex', gap: '8px' },
  navButton: {
    background: 'none', border: 'none', padding: '8px 16px 12px',
    fontFamily: 'var(--font-sans)', fontSize: '0.95rem', cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  actions: { display: 'flex', alignItems: 'center', gap: '16px' },
  themeToggle: {
    background: 'var(--bg-base)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', color: 'var(--text-secondary)',
    width: '40px', height: '40px', display: 'flex', alignItems: 'center',
    justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s', flexShrink: 0,
  },
  connectBtn: { boxShadow: 'var(--shadow-glow)', display: 'flex', alignItems: 'center' },
  walletPill: {
    display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-base)',
    border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)',
    padding: '4px', gap: '4px', cursor: 'pointer',
    transition: 'border-color 0.2s ease',
  },
  balances: {
    display: 'flex', alignItems: 'center', gap: '8px', padding: '0 12px',
    fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)',
  },
  walletAddr: {
    backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)',
    borderRadius: '10px', color: 'var(--text-primary)', padding: '6px 12px',
    fontSize: '0.85rem', fontWeight: 600,
  },
  connectedDot: {
    display: 'inline-block',
    width: '8px', height: '8px',
    borderRadius: '50%',
    backgroundColor: 'var(--color-success)',
    flexShrink: 0,
  },
  chevron: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    marginLeft: '4px',
  },
  mobileActions: { display: 'flex', alignItems: 'center', gap: '8px' },
  hamburger: {
    background: 'var(--bg-base)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', color: 'var(--text-secondary)',
    width: '40px', height: '40px', display: 'flex', alignItems: 'center',
    justifyContent: 'center', cursor: 'pointer', transition: 'all 0.2s',
  },
  mobileMenu: {
    position: 'absolute', top: '100%', left: 0, right: 0,
    backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-color)',
    padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: '4px',
    boxShadow: 'var(--shadow-lg)', zIndex: 99,
  },
  mobileNavButton: {
    background: 'none', border: 'none', padding: '12px 16px',
    fontFamily: 'var(--font-sans)', fontSize: '1rem', cursor: 'pointer',
    textAlign: 'left', borderRadius: 'var(--radius-sm)', transition: 'all 0.2s ease',
  },
  mobileMenuDivider: { height: '1px', backgroundColor: 'var(--border-color)', margin: '8px 0' },
  mobileConnectWrapper: { padding: '8px 0' },
  mobileDisconnectBtn: {
    display: 'flex', alignItems: 'center', gap: '8px',
    background: 'var(--bg-base)', border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)', color: 'var(--text-primary)',
    padding: '10px 16px', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer',
    fontFamily: 'var(--font-sans)', width: '100%',
  },
  dropdown: {
    position: 'absolute',
    right: 0,
    top: 'calc(100% + 8px)',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    borderRadius: 'var(--radius-md)',
    padding: '8px',
    minWidth: '280px',
    boxShadow: 'var(--shadow-lg)',
    zIndex: 200,
  },
  dropdownHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 12px 4px',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: 'var(--color-success)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  dropdownLabel: {},
  dropdownAddress: {
    padding: '4px 12px 12px',
    fontSize: '0.8rem',
    fontFamily: 'monospace',
    color: 'var(--text-primary)',
    wordBreak: 'break-all',
  },
  dropdownItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    width: '100%',
    padding: '10px 12px',
    background: 'transparent',
    border: 'none',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-secondary)',
    fontSize: '0.85rem',
    fontWeight: 500,
    cursor: 'pointer',
    fontFamily: 'var(--font-sans)',
    transition: 'background 0.15s ease',
  },
  dropdownDivider: {
    height: '1px',
    backgroundColor: 'var(--border-color)',
    margin: '4px 0',
  },
};