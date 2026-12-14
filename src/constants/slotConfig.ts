// Slot machine configuration: symbols, probabilities, and payouts

export interface SlotSymbol {
  id: string;
  emoji: string;
  name: string;
  probability: number; // relative weight for random selection
  multiplier: number;  // payout multiplier for 3-of-a-kind
  color: string;
}

export const SLOT_SYMBOLS: SlotSymbol[] = [
  { id: 'cherry', emoji: '🍒', name: 'チェリー', probability: 25, multiplier: 3, color: '#FF4444' },
  { id: 'lemon', emoji: '🍋', name: 'レモン', probability: 22, multiplier: 5, color: '#FFD700' },
  { id: 'bell', emoji: '🔔', name: 'ベル', probability: 18, multiplier: 10, color: '#DAA520' },
  { id: 'diamond', emoji: '💎', name: 'ダイヤ', probability: 8, multiplier: 40, color: '#00BFFF' },
  { id: 'seven', emoji: '7️⃣', name: 'セブン', probability: 3, multiplier: 100, color: '#FF0000' },
];

/** Default bet amount */
export const DEFAULT_BET = 10;

/** Available bet amounts */
import { defaultRules } from '../../server/src/arcade';
export const BET_OPTIONS = defaultRules.bets;

/** Starting coin balance for new users */
export const INITIAL_COINS = 1000;

/** Number of symbols visible per reel (top, center/payline, bottom) */
export const VISIBLE_SYMBOLS = 3;

/** Height of each symbol cell in pixels */
export const SYMBOL_SIZE = 80;

/** Total symbols in a spin strip */
export const STRIP_LENGTH = 35;
