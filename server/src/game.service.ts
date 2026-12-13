import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { assertPlayerIsActive, throwHttpError, findUserForUpdate, runTransactionWithRetry } from './auth.service';
import { CoinTransactionEntity, ProjectEntity, SlotSettingsEntity, Spin, SpinLogEntity, User, UserEntity } from './data-source';

import { calculateSpin } from './slot-engine';

const DEFAULT_REPORT_TIMEZONE = 'Asia/Tokyo';
const createDayFormatter = (timezone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
const MILLISECONDS_PER_DAY = 86_400_000;
export function formatSpinLog(spin: Spin) {
  return { id: spin.sequence, requestId: spin.request_id, bet: spin.bet, payout: spin.payout, donation: spin.donation,
    symbols: spin.result.symbols.map(symbol => symbol.emoji), projectId: String(spin.project_id), projectName: spin.project_name,
    timestamp: spin.created_at.toISOString(), rulesVersion: spin.rules_version };
}

@Injectable()
export class GameService {
  constructor(private readonly dataSource: DataSource) {}

  async spin(userId: number, requestId: string, bet: number, projectId: number) {
    return runTransactionWithRetry(this.dataSource, async manager => {
      const user = await findUserForUpdate(manager, userId);
      assertPlayerIsActive(user);
      const previous = await manager.findOneBy(CoinTransactionEntity, { user_id: userId, request_id: requestId });
      if (previous) {
        const spin = await manager.findOneBy(SpinLogEntity, { user_id: userId, request_id: requestId });
        if (previous.type !== 'spin' || !spin || spin.bet !== bet || spin.project_id !== projectId) return this.mismatch();
        return { result: spin.result, snapshot: await this.snapshot(user, manager) };
      }
      const project = await manager.findOneBy(ProjectEntity, { id: projectId, is_active: true });
      if (!project) return throwHttpError(422, 'PROJECT_UNAVAILABLE', 'この支援先は現在選択できません。');
      if (user.coins < bet) return throwHttpError(422, 'INSUFFICIENT_COINS', 'コインが足りません。');
      const rules = await manager.findOneByOrFail(SlotSettingsEntity, { id: 1 });
      const result = calculateSpin(bet, project.return_percent, undefined, rules.weights);
      user.coins += result.payout - bet;
      user.total_spins++;
      user.total_wins += Number(result.isWin);
      user.total_donated += result.donationAmount;
      user.version++;
      await manager.save(UserEntity, user);
      await manager.insert(SpinLogEntity, { user_id: userId, project_id: projectId, request_id: requestId, sequence: user.total_spins,
        bet, raw_payout: result.rawPayout, payout: result.payout, donation: result.donationAmount, return_percent: project.return_percent,
        rules_version: rules.version, project_name: project.name, result });
      await manager.insert(CoinTransactionEntity, { user_id: userId, request_id: requestId, type: 'spin', amount: result.payout - bet, balance_after: user.coins });
      return { result, snapshot: await this.snapshot(user, manager) };
    });
  }

  async refill(userId: number, requestId: string) {
    return runTransactionWithRetry(this.dataSource, async manager => {
      const user = await findUserForUpdate(manager, userId);
      assertPlayerIsActive(user);
      const previous = await manager.findOneBy(CoinTransactionEntity, { user_id: userId, request_id: requestId });
      if (previous && previous.type !== 'refill') return this.mismatch();
      if (!previous) {
        if (user.coins >= 10) return throwHttpError(422, 'REFILL_NOT_ALLOWED', '無料補充は残高が10コイン未満のときに利用できます。');
        user.coins += 1000;
        user.version++;
        await manager.save(UserEntity, user);
        await manager.insert(CoinTransactionEntity, { user_id: userId, request_id: requestId, type: 'refill', amount: 1000, balance_after: user.coins });
      }
      return { snapshot: await this.snapshot(user, manager) };
    });
  }

  read(userId: number) {
    return runTransactionWithRetry(this.dataSource, async manager => {
      const user = await findUserForUpdate(manager, userId);
      assertPlayerIsActive(user);
      return this.snapshot(user, manager);
    });
  }

  async projects(manager = this.dataSource.manager) {
    const donations = await this.donations(manager);
    const projects = await manager.find(ProjectEntity, { where: { is_active: true }, order: { id: 'ASC' } });
    return projects.map(p => ({ id: String(p.id), name: p.name, country: p.country, region: p.region, description: p.description,
      emoji: p.emoji, flag: p.flag, goal: p.goal, current: p.initial_amount + (donations[p.id] ?? 0),
      currentIncludesContribution: true, selfReturnRate: p.return_percent / 100, luckStars: p.luck_stars }));
  }

  async rankings(user: User, manager = this.dataSource.manager) {
    const users = manager.getRepository(UserEntity);
    const leaders = await users.find({ order: { total_donated: 'DESC', id: 'ASC' }, take: 10 });
    const entry = (player: User, rank: number) => ({ rank, name: player.name, totalDonation: player.total_donated, avatar: '', isYou: player.id === user.id });
    const result = leaders.map((player, index) => entry(player, index + 1));
    if (!result.some(item => item.isYou)) {
      const rank = await users.createQueryBuilder('u').where('u.total_donated > :donated OR (u.total_donated = :donated AND u.id < :id)',
        { donated: user.total_donated, id: user.id }).getCount();
      result.push(entry(user, rank + 1));
    }
    return result;
  }

  report(userId: number, timezone = DEFAULT_REPORT_TIMEZONE) {
    return runTransactionWithRetry(this.dataSource, async manager => {
      const user = await findUserForUpdate(manager, userId);
      assertPlayerIsActive(user);
      return this.makeReport(user, manager, timezone);
    });
  }

  async logs(userId: number, page: number, perPage: number, path: string) {
    const [spins, total] = await this.dataSource.manager.findAndCount(SpinLogEntity, { where: { user_id: userId }, order: { sequence: 'DESC' },
      skip: (page - 1) * perPage, take: perPage });
    const last = Math.max(1, Math.ceil(total / perPage));
    const url = (n: number) => path + '?page=' + n + '&perPage=' + perPage;
    const pages = Array.from(new Set([1, page - 1, page, page + 1, last])).filter(n => n >= 1 && n <= last).sort((a, b) => a - b);
    return { data: spins.map(formatSpinLog), links: { first: url(1), last: url(last), prev: page > 1 ? url(page - 1) : null, next: page < last ? url(page + 1) : null },
      meta: { current_page: page, from: spins.length ? (page - 1) * perPage + 1 : null, last_page: last,
        links: pages.map(n => ({ url: url(n), label: String(n), active: n === page })),
        path, per_page: perPage, to: spins.length ? (page - 1) * perPage + spins.length : null, total } };
  }

  private mismatch(): never {
    return throwHttpError(409, 'REQUEST_MISMATCH', '同じ要求IDに異なる操作が指定されました。');
  }

  private async donations(manager: EntityManager, userId?: number): Promise<Record<string, number>> {
    const query = manager.getRepository(SpinLogEntity).createQueryBuilder('s').select('s.project_id', 'project').addSelect('SUM(s.donation)', 'amount').groupBy('s.project_id');
    if (userId !== undefined) query.where('s.user_id = :userId', { userId });
    const rows = await query.getRawMany<{ project: number; amount: string }>();
    return Object.fromEntries(rows.map(row => [row.project, Number(row.amount)]));
  }

  private async makeReport(user: User, manager: EntityManager, timezone: string) {
    const formatter = createDayFormatter(timezone);
    const today = Date.parse(formatter.format(new Date()) + 'T00:00:00Z');
    const start = today - 13 * MILLISECONDS_PER_DAY;
    // Start far enough back to cover every UTC offset, then group by actual local date.
    const recent = await manager.getRepository(SpinLogEntity).createQueryBuilder('s').select('s.created_at').addSelect('s.donation')
      .where('s.user_id = :id AND s.created_at >= :start', { id: user.id, start: new Date(start - MILLISECONDS_PER_DAY) }).getMany();
    const amounts = new Map<string, number>();
    let total = user.total_donated;
    for (const spin of recent) {
      const date = formatter.format(spin.created_at);
      amounts.set(date, (amounts.get(date) ?? 0) + spin.donation);
      if (date >= new Date(start).toISOString().slice(0, 10)) total -= spin.donation;
    }
    const history = Array.from({ length: 14 }, (_, day) => {
      const date = new Date(start + day * MILLISECONDS_PER_DAY);
      total += amounts.get(date.toISOString().slice(0, 10)) ?? 0;
      return { date: (date.getUTCMonth() + 1) + '/' + date.getUTCDate(), amount: total };
    });
    return { timezone, history, totalSpins: user.total_spins, totalWins: user.total_wins, totalDonated: user.total_donated,
      winRate: user.total_spins ? user.total_wins / user.total_spins : 0 };
  }

  private async snapshot(user: User, manager: EntityManager) {
    const logs = await manager.find(SpinLogEntity, { where: { user_id: user.id }, order: { sequence: 'DESC' }, take: 100 });
    return { profile: { id: user.id, name: user.name, email: user.email, isGuest: user.is_guest }, version: user.version,
      state: { coins: user.coins, totalDonated: user.total_donated, totalSpins: user.total_spins, totalWins: user.total_wins,
        donationsByProject: await this.donations(manager, user.id), slotLogs: logs.map(formatSpinLog) },
      projects: await this.projects(manager), rankings: await this.rankings(user, manager), history: (await this.makeReport(user, manager, DEFAULT_REPORT_TIMEZONE)).history };
  }
}
