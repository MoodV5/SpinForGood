// Game state management via React Context
// Manages coins, donation totals, per-project tracking, and slot history

import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { INITIAL_COINS } from '../constants/slotConfig';

export interface SlotLog {
  id: number;
  bet: number;
  payout: number;
  donation: number;
  symbols: string[];
  projectId: string;
  projectName: string;
  timestamp: Date;
}

interface GameState {
  coins: number;
  totalDonated: number;
  donationsByProject: Record<string, number>; // projectId → total donated
  slotLogs: SlotLog[];
  totalSpins: number;
  totalWins: number;
}

interface GameContextType extends GameState {
  placeBet: (amount: number) => boolean;
  addWinnings: (
    payout: number,
    donation: number,
    symbols: string[],
    bet: number,
    projectId: string,
    projectName: string,
  ) => void;
  addLoss: (symbols: string[], bet: number, projectId: string, projectName: string) => void;
  refillCoins: () => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<GameState>({
    coins: INITIAL_COINS,
    totalDonated: 0,
    donationsByProject: {},
    slotLogs: [],
    totalSpins: 0,
    totalWins: 0,
  });

  const coinsRef = useRef(state.coins);
  coinsRef.current = state.coins;

  const placeBet = useCallback((amount: number): boolean => {
    if (coinsRef.current < amount) return false;
    setState(prev => ({
      ...prev,
      coins: prev.coins - amount,
    }));
    return true;
  }, []);

  const addWinnings = useCallback((
    payout: number,
    donation: number,
    symbols: string[],
    bet: number,
    projectId: string,
    projectName: string,
  ) => {
    setState(prev => ({
      ...prev,
      coins: prev.coins + payout,
      totalDonated: prev.totalDonated + donation,
      donationsByProject: {
        ...prev.donationsByProject,
        [projectId]: (prev.donationsByProject[projectId] || 0) + donation,
      },
      totalSpins: prev.totalSpins + 1,
      totalWins: prev.totalWins + 1,
      slotLogs: [
        {
          id: prev.slotLogs.length + 1,
          bet,
          payout,
          donation,
          symbols,
          projectId,
          projectName,
          timestamp: new Date(),
        },
        ...prev.slotLogs,
      ],
    }));
  }, []);

  const addLoss = useCallback((
    symbols: string[],
    bet: number,
    projectId: string,
    projectName: string,
  ) => {
    setState(prev => ({
      ...prev,
      totalSpins: prev.totalSpins + 1,
      slotLogs: [
        {
          id: prev.slotLogs.length + 1,
          bet,
          payout: 0,
          donation: 0,
          symbols,
          projectId,
          projectName,
          timestamp: new Date(),
        },
        ...prev.slotLogs,
      ],
    }));
  }, []);

  const refillCoins = useCallback(() => {
    setState(prev => ({
      ...prev,
      coins: prev.coins + INITIAL_COINS,
    }));
  }, []);

  return (
    <GameContext.Provider value={{ ...state, placeBet, addWinnings, addLoss, refillCoins }}>
      {children}
    </GameContext.Provider>
  );
};

export const useGame = (): GameContextType => {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame must be used within a GameProvider');
  return context;
};
