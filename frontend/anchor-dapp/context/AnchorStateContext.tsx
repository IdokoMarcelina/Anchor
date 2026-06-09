"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAccount, useConnect, useDisconnect, useBalance } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { formatUnits } from 'viem';
import { useMintTokens } from '@/hooks/useMintTokens';
import { useUpdateProfile } from '@/hooks/useUpdateProfile';
import { useClaimProfit } from '@/hooks/useClaimProfit';
import { useWithdrawVault } from '@/hooks/useWithdrawVault';
import { useRiskOracle } from '@/hooks/useRiskOracle';
import { usePositionSummary } from '@/hooks/usePositionSummary';
import { useSentryRSC } from '@/hooks/useSentryRSC';
import { ensureUnichainSepolia } from '@/utils/chain';

export const RiskMode = { Safe: 0, Balanced: 1, Aggressive: 2 } as const;
export type RiskMode = typeof RiskMode[keyof typeof RiskMode];

export const RiskModeNames: Record<RiskMode, string> = {
  [RiskMode.Safe]: 'Safe',
  [RiskMode.Balanced]: 'Balanced',
  [RiskMode.Aggressive]: 'Aggressive',
};

export const VaultStrategy = { Stable: 0, Growth: 1, Recursive: 2 } as const;
export type VaultStrategy = typeof VaultStrategy[keyof typeof VaultStrategy];

export const VaultStrategyNames: Record<VaultStrategy, string> = {
  [VaultStrategy.Stable]: 'Stable',
  [VaultStrategy.Growth]: 'Growth',
  [VaultStrategy.Recursive]: 'Recursive',
};

export interface LPPosition {
  active: boolean;
  tickLower: number;
  tickUpper: number;
  liquidity: number;
  entryTick: number;
  lastRebalanceBlock: number;
}

export interface UserProfile {
  mode: RiskMode;
  profitTargetBps: number;
  minConfidence: number;
  vaultStrategy: VaultStrategy;
}

export interface RiskState {
  score: number;
  confidence: number;
  updatedAt: Date;
  isStale: boolean;
}

export interface EventLog {
  id: string;
  timestamp: Date;
  type: 'info' | 'success' | 'warn' | 'error';
  message: string;
  txHash: string;
}

export interface WalletState {
  connected: boolean;
  address: string;
  eth: number;
  weth: number;
  usdc: number;
}

export interface VaultState {
  stableBalance: number;
  growthShares: number;
  totalSecuredUsd: number;
}

export interface SentryState {
  subscribed: boolean;
  narrowingBps: number;
}

interface AnchorContextType {
  wallet: WalletState;
  position: LPPosition;
  profile: UserProfile;
  risk: RiskState;
  vault: VaultState;
  sentry: SentryState;
  logs: EventLog[];
  txPending: boolean;
  txMessage: string;
  pendingFeesUsdc: number;

  localSimulation: boolean;
  setLocalSimulation: (val: boolean) => void;

  reactiveSubscribed: boolean;
  reactiveSubscriberCount: number;

  connectWallet: () => void;
  disconnectWallet: () => void;
  mintTokens: () => Promise<void>;
  updateProfile: (mode: RiskMode, profitTarget: number, minConfidence: number, strategy: VaultStrategy) => Promise<void>;
  addLiquidity: (tickLower: number, tickUpper: number, wethAmount: number, usdcAmount: number, hookData?: string) => Promise<void>;
  removeLiquidity: () => Promise<void>;
  claimProfit: () => Promise<void>;
  withdrawVault: (amount: number) => Promise<void>;
  toggleSentry: () => Promise<void>;
  pushRiskScore: (score: number, confidence: number) => Promise<void>;
  clearLogs: () => void;
  triggerManualFeeAccrual: () => void;
}

const AnchorContext = createContext<AnchorContextType | undefined>(undefined);

const defaultPosition: LPPosition = {
  active: false, tickLower: -887220, tickUpper: 887220,
  liquidity: 0, entryTick: 12500, lastRebalanceBlock: 189345,
};

const defaultProfile: UserProfile = {
  mode: RiskMode.Safe, profitTargetBps: 500, minConfidence: 60, vaultStrategy: VaultStrategy.Stable,
};

const defaultRisk: RiskState = {
  score: 0, confidence: 0, updatedAt: new Date(0), isStale: true,
};

export const AnchorStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [wallet, setWallet] = useState<WalletState>({
    connected: false, address: '', eth: 0, weth: 0, usdc: 0,
  });

  const [position, setPosition] = useState<LPPosition>(defaultPosition);
  const [localSimulation, setLocalSimulation] = useState<boolean>(true);
  const [profile, setProfile] = useState<UserProfile>(defaultProfile);
  const [risk, setRisk] = useState<RiskState>(defaultRisk);
  const [vault, setVault] = useState<VaultState>({ stableBalance: 0, growthShares: 0, totalSecuredUsd: 0 });
  const [sentry, setSentry] = useState<SentryState>({ subscribed: false, narrowingBps: 2000 });
  const [logs, setLogs] = useState<EventLog[]>([]);
  const [pendingFeesUsdc, setPendingFeesUsdc] = useState<number>(0);
  const [txPending, setTxPending] = useState<boolean>(false);
  const [txMessage, setTxMessage] = useState<string>('');

  const [reactiveSubscribed, setReactiveSubscribed] = useState<boolean>(false);
  const [reactiveSubscriberCount, setReactiveSubscriberCount] = useState<number>(0);

  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const { data: balanceData } = useBalance({ address });
  const wasConnected = useRef(false);

  const addLog = useCallback((type: EventLog['type'], message: string, txHash: string = '') => {
    setLogs(prev => [{
      id: Math.random().toString(36).slice(2),
      timestamp: new Date(),
      type, message, txHash,
    }, ...prev]);
  }, []);

  // ── Real mint hook ────────────────────────────────────────────────────────
  const { mint, isPending: isMinting, wethBalance, usdcBalance, refetchBalances } = useMintTokens({
    userAddress: address,
    onSuccess: (wethTx, usdcTx) => {
      addLog('success', 'Test tokens minted: 10 WETH & 20,000 USDC', wethTx);
      addLog('info', `USDC mint tx: ${usdcTx}`);
    },
    onError: (err) => addLog('error', `Mint failed: ${err.message}`),
  });

  // ── Real update profile hook ──────────────────────────────────────────────
  const { updateProfile: updateProfileOnChain, isPending: isUpdatingProfile, chainProfile } = useUpdateProfile({
    userAddress: address,
    onSuccess: (txHash) => addLog('success', `ProfileSet on-chain`, txHash),
    onError: (err) => addLog('error', `Profile update failed: ${err.message}`),
  });

  // ── Real claim profit hook ────────────────────────────────────────────────
  const {
    claimProfit: claimProfitOnChain,
    isPending: isClaimingProfit,
    stableBalance: claimStableBalance,
    growthShares: claimGrowthShares,
    wethBalance: claimWethBalance,
    usdcBalance: claimUsdcBalance,
  } = useClaimProfit({
    userAddress: address,
    onSuccess: (txHash) => addLog('success', 'ProfitAnchored: profit swept to ProtectionVault on-chain', txHash),
    onError: (err) => addLog('error', `Claim profit failed: ${err.message}`),
  });

  // ── Real withdraw vault hook ──────────────────────────────────────────────
  const {
    withdraw: withdrawOnChain,
    isPending: isWithdrawing,
    stableBalance: withdrawStableBalance,
    growthShares: withdrawGrowthShares,
    totalSecuredUsd: withdrawTotalSecured,
  } = useWithdrawVault({
    userAddress: address,
    onSuccess: (txHash, amount) => {
      addLog('success', `Withdrawn: $${amount.toFixed(2)} USDC returned from ProtectionVault`, txHash);
    },
    onError: (err) => addLog('error', `Vault withdrawal failed: ${err.message}`),
  });

  // ── Real risk oracle hook ─────────────────────────────────────────────────
  const { risk: chainRisk, refetchRisk } = useRiskOracle();

  // ── Real position summary hook ───────────────────────────────────────────
  const { position: chainPosition, refetchPosition } = usePositionSummary({ userAddress: address });

  // ── SentryRSC on Reactive Network ─────────────────────────────────────────
  const {
    subscribe: reactiveSubscribe,
    unsubscribe: reactiveUnsubscribe,
    readAll: readSentryAll,
  } = useSentryRSC({ userAddress: address });

  // ── Sync on-chain profile → context ──────────────────────────────────────
  useEffect(() => {
    if (!chainProfile) return;
    setProfile(prev => {
      if (
        prev.mode === chainProfile.mode &&
        prev.profitTargetBps === chainProfile.profitTargetBps &&
        prev.minConfidence === chainProfile.minConfidence &&
        prev.vaultStrategy === chainProfile.vaultStrategy
      ) return prev;
      return {
        mode: chainProfile.mode,
        profitTargetBps: chainProfile.profitTargetBps,
        minConfidence: chainProfile.minConfidence,
        vaultStrategy: chainProfile.vaultStrategy,
      };
    });
  }, [chainProfile]);

  // ── Sync on-chain vault balances → context ────────────────────────────────
  // Use withdrawVault hook as source of truth (it reads allBalances + totalSecured)
  useEffect(() => {
    if (localSimulation) return;
    if (!address) return;
    setVault(prev => {
      const stable = withdrawStableBalance;
      const growth = withdrawGrowthShares;
      const total = withdrawTotalSecured;
      if (
        prev.stableBalance === stable &&
        prev.growthShares === growth &&
        prev.totalSecuredUsd === total
      ) return prev;
      return { stableBalance: stable, growthShares: growth, totalSecuredUsd: total };
    });
  }, [withdrawStableBalance, withdrawGrowthShares, withdrawTotalSecured, address, localSimulation]);

  // ── Sync on-chain risk → context ──────────────────────────────────────────
  useEffect(() => {
    if (!chainRisk) return;
    setRisk(prev => {
      if (
        prev.score === chainRisk.score &&
        prev.confidence === chainRisk.confidence &&
        prev.isStale === chainRisk.isStale &&
        prev.updatedAt.getTime() === chainRisk.updatedAt.getTime()
      ) return prev;
      return {
        score: chainRisk.score,
        confidence: chainRisk.confidence,
        updatedAt: chainRisk.updatedAt,
        isStale: chainRisk.isStale,
      };
    });
  }, [chainRisk]);

  // ── Sync on-chain position → context ──────────────────────────────────────
  useEffect(() => {
    if (localSimulation) return;
    if (!chainPosition) return;
    setPosition(prev => {
      if (
        prev.active === chainPosition.active &&
        prev.tickLower === chainPosition.tickLower &&
        prev.tickUpper === chainPosition.tickUpper &&
        prev.liquidity === chainPosition.liquidity &&
        prev.entryTick === chainPosition.entryTick &&
        prev.lastRebalanceBlock === chainPosition.lastRebalanceBlock
      ) return prev;
      return {
        active: chainPosition.active,
        tickLower: chainPosition.tickLower,
        tickUpper: chainPosition.tickUpper,
        liquidity: chainPosition.liquidity,
        entryTick: chainPosition.entryTick,
        lastRebalanceBlock: chainPosition.lastRebalanceBlock,
      };
    });
  }, [chainPosition, localSimulation]);

  // ── Sync SentryRSC on-chain state (Reactive Network) ───────────────────────
  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    const poll = async () => {
      const state = await readSentryAll();
      if (cancelled) return;
      setReactiveSubscribed(state.isSubscribed);
      setReactiveSubscriberCount(Number(state.subscriberCount));
    };
    poll();
    const interval = setInterval(poll, 15_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [address, readSentryAll]);

  // ── Sync on-chain token balances → wallet state ───────────────────────────
  useEffect(() => {
    if (!address) return;
    const w = claimWethBalance || wethBalance;
    const u = claimUsdcBalance || usdcBalance;
    setWallet(prev => ({ ...prev, weth: w, usdc: u }));
  }, [wethBalance, usdcBalance, claimWethBalance, claimUsdcBalance, address]);

  // Set initial status log — client only to avoid SSR mismatch
  useEffect(() => {
    setRisk(prev => ({ ...prev, updatedAt: new Date() }));
    addLog('info', 'Welcome to Anchor LP Protection. Connect wallet to begin.');
  }, [addLog]);

  // ── Sync wagmi wallet state → context ────────────────────────────────────
  useEffect(() => {
    if (isConnected && address) {
      const ethBalance = balanceData
        ? parseFloat(formatUnits(balanceData.value, balanceData.decimals))
        : 0;
      setWallet(prev => ({ ...prev, connected: true, address, eth: ethBalance }));
      if (!wasConnected.current) addLog('success', `Wallet connected: ${address}`);
      wasConnected.current = true;
    } else if (wasConnected.current) {
      setWallet({ connected: false, address: '', eth: 0, weth: 0, usdc: 0 });
      setSentry(prev => ({ ...prev, subscribed: false }));
      addLog('info', 'Wallet disconnected.');
      wasConnected.current = false;
    }
  }, [isConnected, address, balanceData, addLog]);

  const connectWallet = useCallback(() => connect({ connector: injected() }), [connect]);
  const disconnectWallet = useCallback(() => disconnect(), [disconnect]);

  // ── Real mintTokens ───────────────────────────────────────────────────────
  const mintTokens = useCallback(async () => {
    if (!wallet.connected) return;
    setTxPending(true);
    if (localSimulation) {
      setTxMessage('Simulating token mint...');
      await new Promise(resolve => setTimeout(resolve, 1500));
      setWallet(prev => ({ ...prev, weth: prev.weth + 10, usdc: prev.usdc + 20000 }));
      addLog('success', 'Test tokens minted (Simulated): 10 WETH & 20,000 USDC');
      setTxPending(false);
      setTxMessage('');
      return;
    }
    setTxMessage('Switching to Unichain Sepolia...');
    try {
      await ensureUnichainSepolia();
      setTxMessage('Confirm mint transactions in MetaMask...');
      await mint();
    } finally {
      setTxPending(false);
      setTxMessage('');
    }
  }, [wallet.connected, localSimulation, addLog, mint]);

  // ── Simulated tx helper ───────────────────────────────────────────────────
  const runSimulatedTx = async (label: string, execution: () => void, txHash: string = '') => {
    setTxPending(true);
    setTxMessage('Confirm transaction in your wallet...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    setTxMessage('Waiting for block confirmation...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    execution();
    setTxPending(false);
    setTxMessage('');
    addLog('info', `${label} — tx submitted`, txHash || `0x${Math.random().toString(16).slice(2, 10)}...`);
  };

  // ── Real updateProfile ────────────────────────────────────────────────────
  const updateProfile = useCallback(async (
    mode: RiskMode, profitTarget: number, minConfidence: number, strategy: VaultStrategy
  ) => {
    if (!wallet.connected) return;
    setTxPending(true);
    if (localSimulation) {
      setTxMessage('Simulating profile update...');
      await new Promise(resolve => setTimeout(resolve, 1000));
      setProfile({ mode, profitTargetBps: profitTarget, minConfidence, vaultStrategy: strategy });
      addLog('success', `ProfileSet (Simulated): mode=${RiskModeNames[mode]}, target=${profitTarget} bps, strategy=${VaultStrategyNames[strategy]}`);
      setTxPending(false);
      setTxMessage('');
      return;
    }
    setTxMessage('Switching to Unichain Sepolia...');
    try {
      await ensureUnichainSepolia();
      setTxMessage('Confirm profile update in MetaMask...');
      await updateProfileOnChain(mode, profitTarget, minConfidence, strategy);
      setProfile({ mode, profitTargetBps: profitTarget, minConfidence, vaultStrategy: strategy });
      addLog('success', `ProfileSet: mode=${RiskModeNames[mode]}, target=${profitTarget} bps, strategy=${VaultStrategyNames[strategy]}`);
    } finally {
      setTxPending(false);
      setTxMessage('');
    }
  }, [wallet.connected, localSimulation, updateProfileOnChain, addLog]);

  // ── Real claimProfit ──────────────────────────────────────────────────────
  const claimProfit = useCallback(async () => {
    if (!wallet.connected) return;
    setTxPending(true);
    if (localSimulation) {
      setTxMessage('Simulating profit sweep locally...');
      await new Promise(resolve => setTimeout(resolve, 1500));
      const targetPct = profile.profitTargetBps / 100;
      const vaultSecured = (pendingFeesUsdc * (100 - targetPct)) / 100;
      const walletEarned = (pendingFeesUsdc * targetPct) / 100;
      setWallet(prev => ({ ...prev, usdc: prev.usdc + walletEarned }));
      setVault(prev => ({
        stableBalance: prev.stableBalance + (profile.vaultStrategy === VaultStrategy.Stable ? vaultSecured : 0),
        growthShares: prev.growthShares + (profile.vaultStrategy === VaultStrategy.Growth ? vaultSecured / 1.15 : 0),
        totalSecuredUsd: prev.totalSecuredUsd + vaultSecured,
      }));
      setPendingFeesUsdc(0);
      addLog('success', `ProfitSweep (Simulated): Swept $${vaultSecured.toFixed(2)} USDC to vault & $${walletEarned.toFixed(2)} USDC to wallet.`);
      setTxPending(false);
      setTxMessage('');
      return;
    }
    setTxMessage('Switching to Unichain Sepolia...');
    try {
      await ensureUnichainSepolia();
      setTxMessage('Confirm profit claim in MetaMask...');
      await claimProfitOnChain();
      setPendingFeesUsdc(0);
    } finally {
      setTxPending(false);
      setTxMessage('');
    }
  }, [wallet.connected, localSimulation, profile, pendingFeesUsdc, claimProfitOnChain, addLog]);

  // ── Real withdrawVault ────────────────────────────────────────────────────
  const withdrawVault = useCallback(async (amount: number) => {
    if (!wallet.connected) return;
    const currentBalance = localSimulation ? vault.totalSecuredUsd : withdrawTotalSecured;
    if (currentBalance <= 0) {
      addLog('warn', 'No vault balance to withdraw.');
      return;
    }
    const withdrawAmt = (amount > 0 && amount <= currentBalance) ? amount : currentBalance;
    setTxPending(true);
    if (localSimulation) {
      setTxMessage('Simulating vault withdrawal locally...');
      await new Promise(resolve => setTimeout(resolve, 1500));
      setVault(prev => {
        const remaining = Math.max(0, prev.totalSecuredUsd - withdrawAmt);
        return {
          stableBalance: Math.max(0, prev.stableBalance - (profile.vaultStrategy === VaultStrategy.Stable ? withdrawAmt : 0)),
          growthShares: Math.max(0, prev.growthShares - (profile.vaultStrategy === VaultStrategy.Growth ? withdrawAmt / 1.15 : 0)),
          totalSecuredUsd: remaining,
        };
      });
      setWallet(prev => ({ ...prev, usdc: prev.usdc + withdrawAmt }));
      addLog('success', `Withdrawn (Simulated): $${withdrawAmt.toFixed(2)} USDC returned from ProtectionVault`);
      setTxPending(false);
      setTxMessage('');
      return;
    }
    setTxMessage('Switching to Unichain Sepolia...');
    try {
      await ensureUnichainSepolia();
      setTxMessage('Confirm vault withdrawal in MetaMask...');
      await withdrawOnChain(amount > 0 ? amount : undefined);
      await refetchBalances();
    } finally {
      setTxPending(false);
      setTxMessage('');
    }
  }, [wallet.connected, localSimulation, vault, withdrawTotalSecured, profile, withdrawOnChain, refetchBalances, addLog]);

  // ── Simulated: addLiquidity ───────────────────────────────────────────────
  const addLiquidity = useCallback(async (
    tickLower: number, tickUpper: number, wethAmount: number, usdcAmount: number, hookData?: string
  ) => {
    if (!wallet.connected) return;
    const txHash = '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    await runSimulatedTx('Add Liquidity', () => {
      setWallet(prev => ({
        ...prev,
        weth: Math.max(0, prev.weth - wethAmount),
        usdc: Math.max(0, prev.usdc - usdcAmount),
      }));
      setPosition({
        active: true, tickLower, tickUpper,
        liquidity: Math.floor(wethAmount * 1000 + usdcAmount * 10),
        entryTick: 12500, lastRebalanceBlock: 189350,
      });
      addLog('success', `Uniswap v4: Concentrated LP Position opened at range [${tickLower}, ${tickUpper}]`, txHash);
      if (hookData) addLog('info', `Profile initialized via hookData payload: ${hookData}`);
    }, txHash);
  }, [wallet.connected, addLog]);

  // ── Simulated: removeLiquidity ────────────────────────────────────────────
  const removeLiquidity = useCallback(async () => {
    if (!wallet.connected) return;
    const txHash = '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    await runSimulatedTx('Remove Liquidity', () => {
      const returnWeth = 5.0;
      const returnUsdc = 10000.0;
      setWallet(prev => ({
        ...prev,
        weth: prev.weth + returnWeth,
        usdc: prev.usdc + returnUsdc + pendingFeesUsdc,
      }));
      setPosition(defaultPosition);
      setPendingFeesUsdc(0);
      addLog('success', `Uniswap v4: LP Position closed. Returned ~${returnWeth} WETH & ~${returnUsdc + pendingFeesUsdc} USDC to wallet`, txHash);
    }, txHash);
  }, [wallet.connected, pendingFeesUsdc, addLog]);

  const toggleSentry = useCallback(async () => {
    addLog('info', `toggleSentry called. localSimulation=${localSimulation}, wallet.connected=${wallet.connected}, reactiveSubscribed=${reactiveSubscribed}`);
    if (localSimulation) {
      setSentry(prev => {
        const next = !prev.subscribed;
        addLog(next ? 'success' : 'info', next
          ? 'SentryRSC protection activated. Reactive Network monitoring enabled.'
          : 'SentryRSC protection deactivated.');
        return { ...prev, subscribed: next };
      });
      return;
    }
    if (!wallet.connected) {
      addLog('warn', 'toggleSentry: wallet not connected, aborting');
      return;
    }
    setTxPending(true);
    setTxMessage('Confirm subscribe on Reactive Lasna...');
    addLog('info', 'Sending transaction via MetaMask — check your wallet...');
    try {
      const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Request timed out after 60s — check MetaMask')), 60_000));
      if (sentry.subscribed) {
        const txHash = await Promise.race([reactiveUnsubscribe(), timeout]);
        setSentry(prev => ({ ...prev, subscribed: false }));
        addLog('success', `Unsubscribed from SentryRSC on Reactive Network`, txHash);
      } else {
        const txHash = await Promise.race([reactiveSubscribe(), timeout]);
        setSentry(prev => ({ ...prev, subscribed: true }));
        addLog('success', `Subscribed to SentryRSC on Reactive Network`, txHash);
      }
    } catch (err) {
      addLog('error', `SentryRSC tx failed: ${(err as Error).message}`);
    } finally {
      setTxPending(false);
      setTxMessage('');
    }
  }, [localSimulation, wallet.connected, sentry.subscribed, reactiveSubscribe, reactiveUnsubscribe, addLog]);

  const pushRiskScore = useCallback(async (score: number, confidence: number) => {
    const txHash = '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    setTxPending(true);
    setTxMessage('Simulating on-chain Relayer push...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    setRisk({ score, confidence, updatedAt: new Date(), isStale: false });
    setTxPending(false);
    setTxMessage('');
    addLog('success', `RiskUpdated on-chain: Score=${score}/100, Confidence=${confidence}%`, txHash);

    const modeThreshold = profile.mode === RiskMode.Safe ? 40 : profile.mode === RiskMode.Balanced ? 60 : 80;

    if (position.active && sentry.subscribed) {
      if (score >= modeThreshold && confidence >= profile.minConfidence) {
        addLog('warn', `SentryRSC: Divergence risk (${score}) crossed threshold (${modeThreshold}) with confidence ${confidence}%! Triggering automated protection rebalance...`);
        await new Promise(resolve => setTimeout(resolve, 1500));
        const rebalanceTxHash = '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
        const oldWidth = position.tickUpper - position.tickLower;
        const newWidth = Math.floor(oldWidth / 2);
        const newTickLower = position.entryTick - Math.floor(newWidth / 2);
        const newTickUpper = position.entryTick + Math.floor(newWidth / 2);
        let sweepLog = '';
        if (pendingFeesUsdc > 0) {
          const targetPct = profile.profitTargetBps / 100;
          const vaultSecured = (pendingFeesUsdc * (100 - targetPct)) / 100;
          const walletEarned = (pendingFeesUsdc * targetPct) / 100;
          setWallet(prev => ({ ...prev, usdc: prev.usdc + walletEarned }));
          setVault(prev => ({
            stableBalance: prev.stableBalance + (profile.vaultStrategy === VaultStrategy.Stable ? vaultSecured : 0),
            growthShares: prev.growthShares + (profile.vaultStrategy === VaultStrategy.Growth ? vaultSecured / 1.15 : 0),
            totalSecuredUsd: prev.totalSecuredUsd + vaultSecured,
          }));
          setPendingFeesUsdc(0);
          sweepLog = ` Swept $${vaultSecured.toFixed(2)} USDC to vault & $${walletEarned.toFixed(2)} USDC to wallet.`;
        }
        setPosition(prev => ({
          ...prev, tickLower: newTickLower, tickUpper: newTickUpper,
          lastRebalanceBlock: prev.lastRebalanceBlock + Math.floor(Math.random() * 15) + 1,
        }));
        addLog('success', `RangeRebalanced: range contracted to [${newTickLower}, ${newTickUpper}] on Uniswap v4 pool.${sweepLog}`, rebalanceTxHash);
      }
    }

    // Re-sync with on-chain state after push
    await Promise.all([refetchRisk(), refetchPosition()]);
  }, [position, sentry.subscribed, profile, pendingFeesUsdc, addLog, refetchRisk, refetchPosition]);

  const clearLogs = useCallback(() => setLogs([]), []);

  const triggerManualFeeAccrual = useCallback(() => {
    if (!position.active) return;
    const addedFees = Math.floor(Math.random() * 200) + 150;
    setPendingFeesUsdc(prev => prev + addedFees);
    addLog('info', `Simulated Swap volume: accrued +$${addedFees.toFixed(2)} USDC in trading fees.`);
  }, [position.active, addLog]);

  return (
    <AnchorContext.Provider value={{
      wallet, position, profile, risk, vault, sentry,
      logs,
      txPending: txPending || isMinting || isUpdatingProfile || isClaimingProfit || isWithdrawing,
      txMessage, pendingFeesUsdc,
      localSimulation, setLocalSimulation,
      reactiveSubscribed, reactiveSubscriberCount,
      connectWallet, disconnectWallet, mintTokens, updateProfile,
      addLiquidity, removeLiquidity, claimProfit, withdrawVault,
      toggleSentry, pushRiskScore, clearLogs, triggerManualFeeAccrual,
    }}>
      {children}
    </AnchorContext.Provider>
  );
};

export const useAnchor = () => {
  const context = useContext(AnchorContext);
  if (context === undefined) throw new Error('useAnchor must be used within an AnchorStateProvider');
  return context;
};