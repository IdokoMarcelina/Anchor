"use client";

import React from 'react';
import { useConnect } from 'wagmi';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WalletModal: React.FC<WalletModalProps> = ({ isOpen, onClose }) => {
  const { connect, connectors } = useConnect();

  if (!isOpen) return null;

  const handleConnect = (connector: (typeof connectors)[number]) => {
    connect({ connector });
    onClose();
  };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Connect Wallet
          </h3>
          <button onClick={onClose} style={closeBtnStyle} title="Close">
            <CloseIcon />
          </button>
        </div>
        <div style={{ padding: '8px 0' }}>
          {connectors.map((connector) => (
            <button
              key={connector.id}
              onClick={() => handleConnect(connector)}
              style={walletOptionStyle}
              disabled={!connector.ready}
            >
              <span style={walletIconStyle}>
                {connector.name === 'MetaMask' ? <MetaMaskIcon /> :
                 connector.name === 'WalletConnect' ? <WalletConnectIcon /> : <WalletIcon />}
              </span>
              <span style={{ flex: 1, textAlign: 'left', fontWeight: 600 }}>
                {connector.name}
              </span>
              {!connector.ready && (
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Detect</span>
              )}
              <ChevronRight />
            </button>
          ))}
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', margin: '8px 0 0' }}>
          By connecting, you agree to the terms of service.
        </p>
      </div>
    </div>
  );
};

const CloseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
    <path d="M18 6L6 18M6 6l12 12" />
  </svg>
);

const ChevronRight = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18l6-6-6-6" />
  </svg>
);

const WalletIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 12V7H5a2 2 0 0 1 2-2h14V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
    <path d="M21 9v6H11V9h10z" />
  </svg>
);

const MetaMaskIcon = () => (
  <svg width="24" height="24" viewBox="0 0 35 33" fill="none">
    <path d="M32.96 1L20.01 10.46l2.39-5.66L32.96 1z" fill="#E17726" />
    <path d="M2.02 1l12.9 9.53-2.34-5.66L2.02 1z" fill="#E27625" />
    <path d="M28.16 23.38l-3.43 5.26 7.35 2.04 2.12-7.17-6.04-.13z" fill="#E27625" />
    <path d="M.82 23.57l2.1 7.11 7.35-2.04-3.43-5.26-6.02.19z" fill="#E27625" />
    <path d="M9.63 14.49l-2.05 3.09 7.28.33-.25-7.82-4.98 4.4z" fill="#E27625" />
    <path d="M25.37 14.49l-5.03-4.4-.19 7.88 7.28-.33-2.06-3.15z" fill="#E27625" />
    <path d="M10.27 28.64l4.41-2.14-3.8-2.98-.61 5.12z" fill="#E27625" />
    <path d="M20.32 26.5l4.41 2.14-.6-5.12-3.81 2.98z" fill="#E27625" />
    <path d="M24.73 28.64l-4.46-2.16.36 2.9-.04 1.22 4.14-.94z" fill="#D5BFB2" />
    <path d="M10.27 28.64l4.14.94-.04-1.22.36-2.9-4.46 2.18z" fill="#D5BFB2" />
    <path d="M14.45 21.16l-3.68-1.08 2.59-1.18 1.09 2.26z" fill="#233447" />
    <path d="M20.55 21.16l1.09-2.26 2.6 1.18-3.69 1.08z" fill="#233447" />
    <path d="M10.27 28.64l.63-5.14-3.62.07 2.99 5.07z" fill="#CC6228" />
    <path d="M24.1 23.5l.63 5.14 3-.07-2.99-5.07h-.64z" fill="#CC6228" />
    <path d="M25.37 17.58l-7.28.33.45 3.75 1.1-2.26 2.6 1.18 3.13-3.0z" fill="#CC6228" />
    <path d="M10.91 17.58l3.13 3.0 2.6-1.18 1.09 2.26.45-3.75-7.27-.33z" fill="#CC6228" />
    <path d="M9.63 17.58l2.94 3.96-.15 1.08 3.8-2.98-.64-2.06-5.95 0z" fill="#E27525" />
    <path d="M25.37 17.58l-5.94 0-.64 2.06 3.8 2.98-.15-1.08 2.93-3.96z" fill="#E27525" />
    <path d="M16.2 21.66l-3.8 2.98.53 2.43 3.07-1.33v-4.08z" fill="#E27525" />
    <path d="M18.8 21.66v4.08l3.07 1.33.53-2.43-3.6-2.98z" fill="#E27525" />
    <path d="M21.87 24.64l-3.07-1.33v3.17l.04 1.34 3.32-1.36-.29-1.82z" fill="#F5841F" />
    <path d="M13.13 24.64l-.29 1.82 3.32 1.36.04-1.34v-3.17l-3.07 1.33z" fill="#F5841F" />
    <path d="M13.4 27.75l3.32 1.36v-1.16l-.29-.2h-3.03z" fill="#C0AC9D" />
    <path d="M21.6 27.75v1.16l3.32-1.36-.6.2-2.72 0z" fill="#C0AC9D" />
    <path d="M24.73 28.64l-.6-2.46.83-.41 1.9.12-2.13 2.75z" fill="#161616" />
    <path d="M10.27 28.64l-2.13-2.75 1.9-.12.83.41-.6 2.46z" fill="#161616" />
    <path d="M21.48 23.18l-3.07 1.33-.4 1.92.74-1.1 2.73-2.15z" fill="#763E1A" />
    <path d="M13.52 23.18l2.73 2.15.74 1.1-.4-1.92-3.07-1.33z" fill="#763E1A" />
    <path d="M10.91 17.58l.63 2.33-3.13-3.0 2.5.67z" fill="#F5841F" />
    <path d="M24.09 17.58l2.5-.67-3.13 3.0.63-2.33z" fill="#F5841F" />
    <path d="M33.5 6.46l1.1-5.46-1.64 1-2.04 1.52-2.29 1.68" fill="none" />
  </svg>
);

const WalletConnectIcon = () => (
  <svg width="24" height="24" viewBox="0 0 300 185" fill="none">
    <path d="M61.439 54.854c56.882-55.638 149.24-55.638 206.119 0l6.855 6.703a7.07 7.07 0 0 1 0 10.143l-23.444 22.926a3.68 3.68 0 0 1-5.135 0l-9.43-9.224c-39.68-38.812-104.075-38.812-143.756 0l-10.103 9.879a3.68 3.68 0 0 1-5.135 0L54.91 72.155a7.07 7.07 0 0 1 0-10.143l6.529-7.158zm254.607 47.417 20.879 20.415a7.07 7.07 0 0 1 0 10.143l-94.14 92.073c-28.447 27.82-74.563 27.82-103.01 0l-94.14-92.073a7.07 7.07 0 0 1 0-10.143l20.88-20.415a7.07 7.07 0 0 1 9.93 0l94.14 92.073c7.116 6.96 18.613 6.96 25.73 0l94.14-92.073a7.07 7.07 0 0 1 9.93 0z" fill="#3396FF"/>
  </svg>
);

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  backgroundColor: 'rgba(0,0,0,0.5)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  zIndex: 1000,
  backdropFilter: 'blur(4px)',
};

const modalStyle: React.CSSProperties = {
  backgroundColor: 'var(--bg-card)',
  border: '1px solid var(--border-color)',
  borderRadius: 'var(--radius-lg, 16px)',
  padding: '20px',
  width: '340px',
  maxWidth: '90vw',
  boxShadow: 'var(--shadow-lg, 0 20px 60px rgba(0,0,0,0.3))',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: '8px',
};

const closeBtnStyle: React.CSSProperties = {
  background: 'var(--bg-base)',
  border: '1px solid var(--border-color)',
  borderRadius: 'var(--radius-sm, 8px)',
  color: 'var(--text-secondary)',
  width: '32px',
  height: '32px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};

const walletOptionStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  width: '100%',
  padding: '12px 16px',
  background: 'transparent',
  border: '1px solid transparent',
  borderRadius: 'var(--radius-md, 12px)',
  color: 'var(--text-primary)',
  cursor: 'pointer',
  transition: 'all 0.15s ease',
  fontFamily: 'var(--font-sans)',
  fontSize: '0.9rem',
  textAlign: 'left',
};

const walletIconStyle: React.CSSProperties = {
  width: '32px',
  height: '32px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
