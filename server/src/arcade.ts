// Pure game rules shared by Expo (offline) and the authoritative API.
export const shop = [
  { id: 'neon', name: 'ネオン筐体', price: 200, info: '紫とミントのイルミネーション' },
  { id: 'gold', name: 'ゴールド筐体', price: 300, info: '金色のフレームと深紅のパネル' },
  { id: 'aurora', name: '星のシャワー', price: 150, info: '当選時の限定演出' },
  { id: 'premium', name: 'プレミアム会員', price: 500, info: '虹色の筐体と王冠アイコン・期限なし' },
  { id: 'noads', name: '広告を非表示', price: 100, info: 'プレイ画面の協賛バナーを非表示' },
  { id: 'coins', name: '500 コイン', price: 100, info: 'ゲーム内の仮想コインを追加' },
];
export const avatars = ['🌱', '🐳', '🦊', '🌎', '🌟', '👑'];
export const titles = [
  'ルーキー',
  'はじめの一歩',
  '小さな善意',
  '世界の支援者',
  'チャリティーマスター',
  'ラッキーセブン',
];
export const jstDay = (now = Date.now()) => new Date(now + 32400000).toISOString().slice(0, 10);
export const defaultRules = {
  bets: [10, 25, 50, 100, 250, 500, 1000],
  multipliers: [3, 5, 10, 40, 100],
  notice: '',
  sponsor: 'SpinForGood Lab',
  maintenance: false,
  gift: 0,
  giftId: '',
  giftName: '',
  event: 'みんなの支援チャレンジ',
  goal: 100000,
  baseline: 0,
};
export type Rules = typeof defaultRules;
export type ProjectInfo = { win?: number; photo?: string; report?: string; unit?: string; cost?: number };
export function newPlayer() {
  return {
    avatar: '🌱',
    title: titles[0],
    favorites: [] as string[],
    collection: [] as string[],
    skin: 'classic',
    owned: [] as string[],
    credit: 1500,
    bonus: 0,
    free: 0,
    login: '',
    mission: '',
    read: '',
    giftId: '',
    friends: [] as number[],
    lastBet: 0,
    spent: 0,
    day: '',
    budget: 0,
  };
}
export type Player = ReturnType<typeof newPlayer>;
export function achievements(player: Player, donated: number, projects: string[], donations: Record<string, number>) {
  return [
    true,
    donated > 0,
    donated >= 1000,
    projects.length > 0 && projects.every((id) => donations[id] > 0),
    donated >= 100000,
    player.collection.includes('seven3'),
  ];
}
export function recordSpin(player: Player, ids: string[], bet: number, free: boolean, day: string) {
  const match = ids.find((id) => ids.filter((v) => v === id).length > 1);
  if (match) {
    const count = ids.filter((id) => id === match).length;
    if (!player.collection.includes(match + count)) player.collection.push(match + count);
    if (count === 3 && !free) player.bonus++;
  }
  if (free) player.free--;
  else player.lastBet = bet;
  player.spent = (player.day === day ? player.spent : 0) + (free ? 0 : bet);
  player.day = day;
}
export function arcadeAction(
  p: Player,
  action: string,
  value: string,
  rules: Rules,
  day: string,
  projects: string[],
  unlocked: boolean[],
  random: () => number,
): number {
  const fail = (message = 'この操作は現在利用できません。'): never => {
    throw new Error(message);
  };
  switch (action) {
    case 'login':
      if (p.login === day) return fail('本日分は受け取り済みです。');
      p.login = day;
      return 100;
    case 'read':
      if (!projects.includes(value)) return fail();
      p.read = day;
      return 0;
    case 'mission':
      if (p.read !== day || p.mission === day) return fail();
      p.mission = day;
      return 50;
    case 'gift':
      if (!rules.gift || !rules.giftId || rules.giftId !== value || p.giftId === value) return fail();
      p.giftId = value;
      return rules.gift;
    case 'favorite':
      if (!projects.includes(value)) return fail();
      p.favorites = p.favorites.includes(value) ? p.favorites.filter((v) => v !== value) : [...p.favorites, value];
      return 0;
    case 'bonus':
      if (!p.bonus || !['0', '1', '2'].includes(value)) return fail();
      p.bonus--;
      p.free += 1 + ((Math.floor(random() * 3) + Number(value)) % 3);
      return 0;
    case 'avatar':
      if (!avatars.includes(value) || (value === '👑' && !p.owned.includes('premium'))) return fail();
      p.avatar = value;
      return 0;
    case 'title':
      if (!unlocked[titles.indexOf(value)]) return fail();
      p.title = value;
      return 0;
    case 'skin':
      if (value !== 'classic' && (!['gold', 'neon', 'premium'].includes(value) || !p.owned.includes(value)))
        return fail();
      p.skin = value;
      return 0;
    case 'budget':
      if (!/^\d{1,7}$/.test(value)) return fail();
      p.budget = Number(value);
      return 0;
    case 'charge':
      if (p.credit >= 1500) return fail();
      p.credit = 1500;
      return 0;
    case 'buy': {
      const item = shop.find((s) => s.id === value);
      if (!item || p.owned.includes(value)) return fail();
      if (p.credit < item.price) return fail('デモ残高を補充してください。');
      p.credit -= item.price;
      if (value === 'coins') return 500;
      p.owned.push(value);
      if (['neon', 'gold', 'premium'].includes(value)) p.skin = value;
      return 0;
    }
    default:
      return fail();
  }
}
