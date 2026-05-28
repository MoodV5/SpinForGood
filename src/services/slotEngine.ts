// Slot engine: probability-weighted random selection with luck-adjusted odds

import { SLOT_SYMBOLS, SlotSymbol, STRIP_LENGTH } from '../constants/slotConfig';

/**
 * Select a random symbol index using the given probability weights.
 */
function getRandomSymbolIndex(weights: number[]): number {
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let random = Math.random() * totalWeight;

  for (let i = 0; i < weights.length; i++) {
    random -= weights[i];
    if (random <= 0) return i;
  }
  return weights.length - 1;
}

export interface SpinResult {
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
export function spin(bet: number, selfReturnRate: number): SpinResult {
  const luckModifier = 1 - selfReturnRate; // 0.15 to 0.75

  // Calculate outright win rates based on how generous the donation is
  // High donation (luck=0.75) -> ~70% win rate
  // Low donation (luck=0.15) -> ~22% win rate
  const targetWinRate = luckModifier * 0.8 + 0.1;
  const isWinRoll = Math.random() < targetWinRate;

  const weights = SLOT_SYMBOLS.map(s => s.probability);
  let reels: number[] = [];

  if (isWinRoll) {
    // Determine if it's a 3-of-a-kind (Jackpot) or 2-of-a-kind
    // High donation -> up to 30% of wins are jackpots. Low donation -> ~6% are jackpots.
    const chance3 = luckModifier * 0.4;
    const is3ofAKind = Math.random() < chance3;

    if (is3ofAKind) {
      const s = getRandomSymbolIndex(weights);
      reels = [s, s, s];
    } else {
      const s1 = getRandomSymbolIndex(weights);
      let s2 = getRandomSymbolIndex(weights);
      while (s2 === s1) s2 = getRandomSymbolIndex(weights); // Ensure it's not a 3-of-a-kind

      // Place the odd symbol at a random position
      const pos = Math.floor(Math.random() * 3);
      reels = [s1, s1, s1];
      reels[pos] = s2;
    }
  } else {
    // Force a loss: 3 different symbols
    const s1 = getRandomSymbolIndex(weights);
    let s2 = getRandomSymbolIndex(weights);
    while (s2 === s1) s2 = getRandomSymbolIndex(weights);
    let s3 = getRandomSymbolIndex(weights);
    while (s3 === s1 || s3 === s2) s3 = getRandomSymbolIndex(weights);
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

/**
 * Generate a strip of symbol indices for visual reel animation.
 */
export function generateStrip(targetIndex: number, length: number = STRIP_LENGTH): number[] {
  const strip: number[] = [];
  const numSymbols = SLOT_SYMBOLS.length;

  for (let i = 0; i < length; i++) {
    if (i === length - 2) {
      strip.push(targetIndex);
    } else {
      strip.push(Math.floor(Math.random() * numSymbols));
    }
  }

  return strip;
}
