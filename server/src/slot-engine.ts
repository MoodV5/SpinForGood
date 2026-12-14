import { randomInt } from 'node:crypto';
import { defaultRules, type Rules } from './arcade';
import type { SpinResult } from './data-source';

export const BET_OPTIONS = defaultRules.bets;
export const MAX_SYMBOL_WEIGHT = 10_000;
export const SLOT_SYMBOLS = [
  { id: 'cherry', emoji: '🍒', name: 'チェリー', probability: 25, multiplier: 3, color: '#FF4444' },
  { id: 'lemon', emoji: '🍋', name: 'レモン', probability: 22, multiplier: 5, color: '#FFD700' },
  { id: 'bell', emoji: '🔔', name: 'ベル', probability: 18, multiplier: 10, color: '#DAA520' },
  { id: 'diamond', emoji: '💎', name: 'ダイヤ', probability: 8, multiplier: 40, color: '#00BFFF' },
  { id: 'seven', emoji: '7️⃣', name: 'セブン', probability: 3, multiplier: 100, color: '#FF0000' },
];

export function calculateSpin(bet: number, returnPercent: number, random = () => randomInt(1_000_000_000) / 1_000_000_000,
  weights?: Record<string, number>, rules: Rules = defaultRules, win?: number): SpinResult {
  if (!rules.bets.includes(bet) || !Number.isInteger(returnPercent) || returnPercent < 0 || returnPercent > 100) throw new Error('Invalid spin parameters');
  const luck = 1 - returnPercent / 100;
  const symbols = SLOT_SYMBOLS.map((s,i) => ({ ...s, multiplier: rules.multipliers[i], probability: weights ? weights[s.id] : s.probability }));
  if (symbols.some(s => !Number.isSafeInteger(s.probability) || s.probability < 0 || s.probability > MAX_SYMBOL_WEIGHT)
    || !symbols.some(s => s.probability > 0)) throw new Error('Invalid symbol weights');
  const choose = (excluded: number[] = []) => {
    const available = symbols.map((_, index) => index).filter(index => !excluded.includes(index));
    const total = available.reduce((sum, i) => sum + symbols[i].probability, 0);
    // With only one or two enabled symbols, fill distinct non-matching positions uniformly.
    if (!total) return available[Math.floor(random() * available.length)];
    let target = random() * total;
    return available.find(i => (target -= symbols[i].probability) < 0)!;
  };
  let reels: number[];
  let matchCount = 0;
  let rawPayout = 0;
  if (random() < (win === undefined ? luck * 0.8 + 0.1 : win / 100)) {
    matchCount = random() < luck * 0.4 ? 3 : 2;
    const first = choose();
    reels = [first, first, first];
    if (matchCount === 2) {
      const odd = choose([first]);
      reels[Math.floor(random() * 3)] = odd;
    }
    rawPayout = Math.floor(bet * symbols[first].multiplier / (matchCount === 3 ? 1 : 5));
  } else {
    reels = [];
    while (reels.length < 3) reels.push(choose(reels));
  }
  const payout = Math.floor(rawPayout * returnPercent / 100);
  return { reels, symbols: reels.map(index => symbols[index]), isWin: matchCount >= 2, matchCount, rawPayout, payout, donationAmount: rawPayout - payout };
}
