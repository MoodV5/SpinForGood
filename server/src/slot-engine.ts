import { randomInt } from 'node:crypto';
import type { SpinResult } from './data-source';

export const BET_OPTIONS = [10, 25, 50, 100];
const symbols = [
  { id: 'cherry', emoji: '🍒', name: 'チェリー', probability: 25, multiplier: 3, color: '#FF4444' },
  { id: 'lemon', emoji: '🍋', name: 'レモン', probability: 22, multiplier: 5, color: '#FFD700' },
  { id: 'bell', emoji: '🔔', name: 'ベル', probability: 18, multiplier: 10, color: '#DAA520' },
  { id: 'diamond', emoji: '💎', name: 'ダイヤ', probability: 8, multiplier: 40, color: '#00BFFF' },
  { id: 'seven', emoji: '7️⃣', name: 'セブン', probability: 3, multiplier: 100, color: '#FF0000' },
];

export function calculateSpin(bet: number, returnPercent: number, random = () => randomInt(1_000_000_000) / 1_000_000_000): SpinResult {
  if (!BET_OPTIONS.includes(bet) || !Number.isInteger(returnPercent) || returnPercent < 0 || returnPercent > 100) throw new Error('Invalid spin parameters');
  const luck = 1 - returnPercent / 100;
  const weights = symbols.map(symbol => symbol.probability);
  const choose = () => {
    let target = random() * weights.reduce((total, weight) => total + weight, 0);
    return weights.findIndex(weight => (target -= weight) < 0);
  };
  let reels: number[];
  let matchCount = 0;
  let rawPayout = 0;
  if (random() < luck * 0.8 + 0.1) {
    matchCount = random() < luck * 0.4 ? 3 : 2;
    const first = choose();
    reels = [first, first, first];
    if (matchCount === 2) {
      weights[first] = 0;
      const odd = choose();
      reels[Math.floor(random() * 3)] = odd;
    }
    rawPayout = Math.floor(bet * symbols[first].multiplier / (matchCount === 3 ? 1 : 5));
  } else {
    reels = Array.from({ length: 3 }, () => {
      const next = choose();
      weights[next] = 0;
      return next;
    });
  }
  const payout = Math.floor(rawPayout * returnPercent / 100);
  return { reels, symbols: reels.map(index => symbols[index]), isWin: matchCount >= 2, matchCount, rawPayout, payout, donationAmount: rawPayout - payout };
}
