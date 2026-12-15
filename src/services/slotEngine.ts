// Slot engine: probability-weighted random selection with luck-adjusted odds

import { BET_OPTIONS, SLOT_SYMBOLS, SlotSymbol, STRIP_LENGTH, VISIBLE_SYMBOLS } from '../constants/slotConfig';

/**
 * Select a random symbol index using the given probability weights.
 */
function getRandomSymbolIndex(weights: number[], randomNumber: () => number): number {
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let random = randomNumber() * totalWeight;

  for (let i = 0; i < weights.length; i++) {
    random -= weights[i];
    if (random < 0) return i;
  }
  return weights.length - 1;
}

export interface SpinResult {
  free?: boolean;
  reels: number[];        // 3 symbol indices (one per reel)
  symbols: SlotSymbol[];  // the actual symbol objects
  isWin: boolean;
  matchCount: number;     // 0, 2, or 3
  rawPayout: number;      // total payout before donation split
  payout: number;         // coins returned to user (rawPayout × selfReturnRate)
  donationAmount: number; // coins going to donation (rawPayout × donationRate)
}

/**
 * Execute a spin with probability drastically adjusted by the selected project's selfReturnRate.
 *
 * @param bet - coins wagered
 * @param selfReturnRate - fraction of winnings returned to user (0.0–1.0)
 */
export function getWinProbability(selfReturnRate: number): number {
  return (1 - selfReturnRate) * 0.8 + 0.1;
}

export function spin(bet: number, selfReturnRate: number, randomNumber = Math.random): SpinResult {
  if (!BET_OPTIONS.includes(bet) || !Number.isFinite(selfReturnRate) || selfReturnRate < 0 || selfReturnRate > 1) {
    throw new Error('Invalid spin parameters');
  }
  const luckModifier = 1 - selfReturnRate; // 0.15 to 0.75

  // Calculate outright win rates based on how generous the donation is
  // High donation (luck=0.75) -> ~70% win rate
  // Low donation (luck=0.15) -> ~22% win rate
  const targetWinRate = getWinProbability(selfReturnRate);
  const isWinRoll = randomNumber() < targetWinRate;

  const weights = SLOT_SYMBOLS.map(s => s.probability);
  let reels: number[] = [];

  if (isWinRoll) {
    // Determine if it's a 3-of-a-kind (Jackpot) or 2-of-a-kind
    // High donation -> up to 30% of wins are jackpots. Low donation -> ~6% are jackpots.
    const chance3 = luckModifier * 0.4;
    const is3ofAKind = randomNumber() < chance3;

    if (is3ofAKind) {
      const s = getRandomSymbolIndex(weights, randomNumber);
      reels = [s, s, s];
    } else {
      const s1 = getRandomSymbolIndex(weights, randomNumber);
      const s2 = getRandomSymbolIndex(weights.map((weight, i) => i === s1 ? 0 : weight), randomNumber);

      // Place the odd symbol at a random position
      const pos = Math.floor(randomNumber() * 3);
      reels = [s1, s1, s1];
      reels[pos] = s2;
    }
  } else {
    // Force a loss: 3 different symbols
    const s1 = getRandomSymbolIndex(weights, randomNumber);
    const s2 = getRandomSymbolIndex(weights.map((weight, i) => i === s1 ? 0 : weight), randomNumber);
    const s3 = getRandomSymbolIndex(weights.map((weight, i) => i === s1 || i === s2 ? 0 : weight), randomNumber);
    reels = [s1, s2, s3];
  }

  const symbols = reels.map(i => SLOT_SYMBOLS[i]);

  let matchCount = 0;
  let rawPayout = 0;

  // Check for 3-of-a-kind
  if (reels[0] === reels[1] && reels[1] === reels[2]) {
    matchCount = 3;
    rawPayout = bet * symbols[0].multiplier;
  }
  // Check for 2-of-a-kind (any pair)
  else if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
    matchCount = 2;
    let matchingSymbol: SlotSymbol;
    if (reels[0] === reels[1]) matchingSymbol = symbols[0];
    else if (reels[1] === reels[2]) matchingSymbol = symbols[1];
    else matchingSymbol = symbols[0];
    rawPayout = Math.floor(bet * matchingSymbol.multiplier * 0.2);
  }

  // Split payout: user keeps selfReturnRate, rest goes to donation
  const userPayout = Math.floor(rawPayout * selfReturnRate);
  const donationAmount = rawPayout - userPayout;

  return {
    reels,
    symbols,
    isWin: matchCount >= 2,
    matchCount,
    rawPayout,
    payout: userPayout,
    donationAmount,
  };
}

// Each reel shows every symbol once per turn. This order is for display only.
const REEL_ORDERS = [
  [0, 1, 2, 3, 4],
  [0, 2, 4, 1, 3],
  [0, 3, 1, 4, 2],
];

export function generateStrip(
  targetIndex: number,
  length: number = STRIP_LENGTH,
  reelIndex = 0,
  previousIndex?: number,
): number[] {
  const order = REEL_ORDERS[reelIndex];
  const count = order.length;
  const wrap = (position: number) => ((position % count) + count) % count;
  const center = Math.floor(VISIBLE_SYMBOLS / 2);
  const target = order.indexOf(targetIndex);
  let travel = length - VISIBLE_SYMBOLS;

  // Add a partial turn so the first frame matches the previous stop.
  if (travel > 0 && previousIndex !== undefined) {
    travel += wrap(target - order.indexOf(previousIndex) - travel);
  }

  const first = target - center - travel;
  return Array.from({ length: travel + VISIBLE_SYMBOLS }, (_, i) => order[wrap(first + i)]);
}
