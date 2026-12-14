import { newPlayer, recordSpin, jstDay, type Player } from '../../server/src/arcade';
import { BET_OPTIONS, INITIAL_COINS } from '../constants/slotConfig';
import { DONATION_PROJECTS, DonationProject } from './mockData';
import { SpinResult } from './slotEngine';

export interface SlotLog {
  free?: boolean;
  id: number;
  bet: number;
  payout: number;
  donation: number;
  symbols: string[];
  projectId: string;
  projectName: string;
  timestamp: Date;
}

export interface GameState {
  player?: Player;
  nickname?: string;
  coins: number;
  totalDonated: number;
  donationsByProject: Record<string, number>;
  slotLogs: SlotLog[];
  totalSpins: number;
  totalWins: number;
}

export function createInitialState(): GameState {
  return { coins: INITIAL_COINS, totalDonated: 0, donationsByProject: {}, slotLogs: [], totalSpins: 0, totalWins: 0 };
}

/** Commit the bet, payout, donation and history together, before playing animation. */
export function applySpin(state: GameState, bet: number, project: DonationProject, result: SpinResult, timestamp = new Date()): GameState {
  const player = { ...newPlayer(), ...state.player, collection: [...(state.player?.collection ?? [])] };
  if (result.free && (!player.free || bet !== BET_OPTIONS[0])) throw new Error('Invalid free spin');
  if (!BET_OPTIONS.includes(bet) || (!result.free && state.coins < bet)) throw new Error('Invalid or unaffordable bet');
  const day = jstDay(timestamp.getTime());
  if (!result.free && player.budget && (player.day === day ? player.spent : 0) + bet > player.budget) throw new Error('本日のコイン上限に達します。');
  recordSpin(player,result.symbols.map(s => s.id),bet,Boolean(result.free),day);
  const cost = result.free ? 0 : bet;
  return {
    ...state, player,
    coins: state.coins - cost + result.payout,
    totalDonated: state.totalDonated + result.donationAmount,
    donationsByProject: {
      ...state.donationsByProject,
      [project.id]: (state.donationsByProject[project.id] ?? 0) + result.donationAmount,
    },
    totalSpins: state.totalSpins + 1,
    totalWins: state.totalWins + Number(result.isWin),
    slotLogs: [{
      id: state.totalSpins + 1, bet: cost, free: Boolean(result.free), payout: result.payout, donation: result.donationAmount,
      symbols: result.symbols.map(symbol => symbol.emoji),
      projectId: project.id, projectName: project.name, timestamp,
    }, ...state.slotLogs],
  };
}

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export function serializeGame(state: GameState): string {
  return JSON.stringify({ version: 1, state });
}

/** Reject incompatible/corrupt saves instead of silently replacing player data. */
export function deserializeGame(raw: string): GameState {
  const saved = JSON.parse(raw);
  const state = saved?.state;
  if (saved?.version !== 1 || !state ||
    ![state.coins, state.totalDonated, state.totalSpins, state.totalWins].every(isCount) ||
    !Array.isArray(state.slotLogs) || state.totalSpins !== state.slotLogs.length ||
    !state.donationsByProject || typeof state.donationsByProject !== 'object' ||
    Array.isArray(state.donationsByProject)) {
    throw new Error('Invalid save data');
  }
  const donations: Record<string, number> = {};
  let wins = 0;
  const slotLogs: SlotLog[] = state.slotLogs.map((log: any, index: number) => {
    const timestamp = new Date(log?.timestamp);
    if (!log || log.id !== state.totalSpins - index ||
      (log.free === true ? log.bet !== 0 : !BET_OPTIONS.includes(log.bet)) || !isCount(log.payout) || !isCount(log.donation) ||
      !Array.isArray(log.symbols) || log.symbols.length !== 3 ||
      !log.symbols.every((symbol: unknown) => typeof symbol === 'string') ||
      !DONATION_PROJECTS.some(project => project.id === log.projectId) ||
      typeof log.projectName !== 'string' || typeof log.timestamp !== 'string' ||
      !Number.isFinite(timestamp.getTime())) {
      throw new Error('Invalid play history');
    }
    donations[log.projectId] = (donations[log.projectId] ?? 0) + log.donation;
    if (log.payout + log.donation > 0) wins += 1;
    return { ...log, timestamp };
  });
  const entries = Object.entries(state.donationsByProject);
  if (wins !== state.totalWins ||
    Object.values(donations).reduce((sum, amount) => sum + amount, 0) !== state.totalDonated ||
    entries.some(([id, amount]) => !isCount(amount) || amount !== donations[id]) ||
    Object.keys(donations).some(id => state.donationsByProject[id] !== donations[id])) {
    throw new Error('Inconsistent donation totals');
  }
  return { ...state, slotLogs };
}
