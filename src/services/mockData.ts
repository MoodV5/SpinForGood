// Mock data for rankings, donation history, and projects

export interface RankingEntry {
  isYou?: boolean;
  rank: number;
  name: string;
  totalDonation: number;
  avatar: string;
}

export const MOCK_RANKINGS: RankingEntry[] = [
  { rank: 1, name: 'Sakura',  totalDonation: 52300, avatar: '👑' },
  { rank: 2, name: 'Takeshi', totalDonation: 41200, avatar: '🥈' },
  { rank: 3, name: 'Hana',    totalDonation: 38900, avatar: '🥉' },
  { rank: 4, name: 'Kenji',   totalDonation: 27500, avatar: '🎰' },
  { rank: 5, name: 'Yuki',    totalDonation: 22100, avatar: '🎰' },
  { rank: 6, name: 'Ryo',     totalDonation: 19800, avatar: '🎰' },
  { rank: 7, name: 'Mika',    totalDonation: 15400, avatar: '🎰' },
];

export interface DonationHistory {
  date: string;
  amount: number;
}

/**
 * Generate mock donation history over the last 14 days.
 * Distributes the totalDonated amount randomly across days.
 */
export function generateMockDonationHistory(totalDonated: number): DonationHistory[] {
  const history: DonationHistory[] = [];
  const days = 14;
  let cumulative = 0;

  for (let i = days; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);

    const dailyAmount = i === 0
      ? Math.max(0, totalDonated - cumulative)
      : Math.floor(Math.random() * (totalDonated / days) * 1.5);

    cumulative += dailyAmount;

    history.push({
      date: `${date.getMonth() + 1}/${date.getDate()}`,
      amount: cumulative > totalDonated ? totalDonated : cumulative,
    });
  }

  return history;
}

import type { ProjectInfo } from '../../server/src/arcade';
export interface DonationProject extends ProjectInfo {
  currentIncludesContribution?: boolean;
  id: string;
  name: string;
  country: string;
  region: string;
  description: string;
  goal: number;
  current: number;
  emoji: string;
  flag: string;
  /** Fraction of winnings returned to user (0.0–1.0). Rest goes to donation. */
  selfReturnRate: number;
  /** 1–5 star rating showing luck level (higher = better odds) */
  luckStars: number;
}

export const DONATION_PROJECTS: DonationProject[] = [
  {
    id: '1',
    name: 'きれいな水プロジェクト',
    country: 'ケニア',
    region: 'アフリカ',
    description: '安全な飲料水を届けるための井戸建設プロジェクト。地域住民が清潔な水にアクセスできるようになります。',
    goal: 100000,
    current: 67000,
    emoji: '💧',
    flag: '🇰🇪',
    selfReturnRate: 0.25,
    luckStars: 5,
  },
  {
    id: '2',
    name: '学校建設プロジェクト',
    country: 'カンボジア',
    region: 'アジア',
    description: '子どもたちに教育機会を提供するための学校を建設。未来の世代に学びの場を届けます。',
    goal: 150000,
    current: 89000,
    emoji: '🏫',
    flag: '🇰🇭',
    selfReturnRate: 0.40,
    luckStars: 4,
  },
  {
    id: '3',
    name: '食料支援プログラム',
    country: 'エチオピア',
    region: 'アフリカ',
    description: '飢餓に苦しむ家族への栄養食料パッケージの配布。命をつなぐ食事を届けます。',
    goal: 80000,
    current: 45000,
    emoji: '🍚',
    flag: '🇪🇹',
    selfReturnRate: 0.50,
    luckStars: 3,
  },
  {
    id: '4',
    name: '医療支援プロジェクト',
    country: 'バングラデシュ',
    region: 'アジア',
    description: '農村部にクリニックを設置し、医薬品を供給。適切な医療へのアクセスを実現します。',
    goal: 120000,
    current: 78000,
    emoji: '🏥',
    flag: '🇧🇩',
    selfReturnRate: 0.65,
    luckStars: 2,
  },
  {
    id: '5',
    name: '森林再生プロジェクト',
    country: 'マダガスカル',
    region: 'アフリカ',
    description: '伐採された熱帯雨林の再生と地域コミュニティ支援。自然と人の共存を目指します。',
    goal: 200000,
    current: 112000,
    emoji: '🌳',
    flag: '🇲🇬',
    selfReturnRate: 0.75,
    luckStars: 1,
  },
  {
    id: '6',
    name: '災害復興支援',
    country: 'ネパール',
    region: 'アジア',
    description: '自然災害からの復興を支援。住居の再建と生活基盤の回復をサポートします。',
    goal: 180000,
    current: 95000,
    emoji: '🏠',
    flag: '🇳🇵',
    selfReturnRate: 0.85,
    luckStars: 1,
  },
];
