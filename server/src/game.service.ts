import { Injectable } from '@nestjs/common';
import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { defaultRules, jstDay, arcadeAction, newPlayer, achievements, recordSpin } from './arcade';
import { invalidInput, readText } from './auth.service';
import { DataSource, EntityManager, In } from 'typeorm';
import { assertPlayerIsActive, throwHttpError, findUserForUpdate, runTransactionWithRetry } from './auth.service';
import { CoinTransactionEntity, ProjectEntity, SlotSettingsEntity, Spin, SpinLogEntity, User, UserEntity } from './data-source';

import { calculateSpin } from './slot-engine';

const DEFAULT_REPORT_TIMEZONE = 'Asia/Tokyo';
const createDayFormatter = (timezone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
const MILLISECONDS_PER_DAY = 86_400_000;
export function formatSpinLog(spin: Spin) {
  return { id: spin.sequence, requestId: spin.request_id, bet: spin.result.free ? 0 : spin.bet, free: Boolean(spin.result.free), payout: spin.payout, donation: spin.donation,
    symbols: spin.result.symbols.map(symbol => symbol.emoji), projectId: String(spin.project_id), projectName: spin.project_name,
    timestamp: spin.created_at.toISOString(), rulesVersion: spin.rules_version };
}

@Injectable()
export class GameService {
  constructor(private readonly dataSource: DataSource) {}

  async action(userId: number, version: number, action: string, value: string) {
    return runTransactionWithRetry(this.dataSource, async manager => {
      const user = await findUserForUpdate(manager, userId);
      assertPlayerIsActive(user);
      if (version !== user.version) return throwHttpError(409,'STALE','最新の状態を取得しました。内容を確認してください。');
      const rules = (await manager.findOneByOrFail(SlotSettingsEntity, { id: 1 })).rules ?? defaultRules;
      const p = { ...newPlayer(), ...user.arcade };
      let amount = 0;
      if (action === 'name') {
        if (user.is_admin) return invalidInput('管理者設定で変更してください。');
        user.name = readText(value, '表示名', 40);
      } else if (action === 'invite') {
        user.friend_code = randomBytes(8).toString('hex');
      } else if (action === 'friend') {
        const friend = await manager.findOneBy(UserEntity, { friend_code: value.trim(), is_suspended: false });
        if (!friend || user.id === friend.id || p.friends.includes(friend.id) || p.friends.length >= 50) return invalidInput('コードを確認してください。登録は50件までです。');
        p.friends.push(friend.id);
      } else if (action === 'remove') {
        p.friends = p.friends.filter(id => String(id) !== value);
      } else {
        const projects = (await manager.findBy(ProjectEntity, { is_active: true })).map(s => String(s.id));
        const unlocked = achievements(p, user.total_donated, projects, await this.donations(manager,user.id));
        try {
          amount = arcadeAction(p,action,value,rules,jstDay(),projects,unlocked,() => randomInt(3) / 3);
        } catch (e) { return invalidInput((e as Error).message); }
      }
      user.arcade = p;
      user.coins += amount;
      user.version++;
      await manager.save(UserEntity,user);
      if (amount) await manager.insert(CoinTransactionEntity, { user_id: userId, request_id: randomUUID(), type: action, amount, balance_after: user.coins });
      return this.snapshot(user,manager);
    });
  }

  async spin(userId: number, requestId: string, bet: number, projectId: number, free = false) {
    return runTransactionWithRetry(this.dataSource, async manager => {
      const user = await findUserForUpdate(manager, userId);
      assertPlayerIsActive(user);
      const previous = await manager.findOneBy(CoinTransactionEntity, { user_id: userId, request_id: requestId });
      if (previous) {
        const spin = await manager.findOneBy(SpinLogEntity, { user_id: userId, request_id: requestId });
        if (previous.type !== 'spin' || !spin || spin.bet !== bet || spin.project_id !== projectId || Boolean(spin.result.free) !== free) return this.mismatch();
        return { result: spin.result, snapshot: await this.snapshot(user, manager) };
      }
      const project = await manager.findOneBy(ProjectEntity, { id: projectId, is_active: true });
      if (!project) return throwHttpError(422, 'PROJECT_UNAVAILABLE', 'この支援先は現在選択できません。');
      const rules = await manager.findOneByOrFail(SlotSettingsEntity, { id: 1 });
      const config = rules.rules ?? defaultRules;
      const player = { ...newPlayer(), ...user.arcade };
      if (config.maintenance) return invalidInput('メンテナンス中です。');
      if (!config.bets.includes(bet) || (free && (!player.free || bet !== config.bets[0]))) return invalidInput('ベットの設定を更新してください。');
      const cost = free ? 0 : bet;
      if (user.coins < cost) return throwHttpError(422, 'INSUFFICIENT_COINS', 'コインが足りません。');
      const day = jstDay();
      if (cost && player.budget && (day === player.day ? player.spent : 0) + cost > player.budget) return invalidInput('本日のコイン上限に達します。');
      const result = calculateSpin(bet, project.return_percent, undefined, rules.weights, config, project.info?.win);
      result.free = free;
      recordSpin(player, result.symbols.map(s => s.id), bet, free, day);
      user.arcade = player;
      user.coins += result.payout - cost;
      user.total_spins++;
      user.total_wins += Number(result.isWin);
      user.total_donated += result.donationAmount;
      user.version++;
      await manager.save(UserEntity, user);
      await manager.insert(SpinLogEntity, { user_id: userId, project_id: projectId, request_id: requestId, sequence: user.total_spins,
        bet, raw_payout: result.rawPayout, payout: result.payout, donation: result.donationAmount, return_percent: project.return_percent,
        rules_version: rules.version, project_name: project.name, result });
      await manager.insert(CoinTransactionEntity, { user_id: userId, request_id: requestId, type: 'spin', amount: result.payout - cost, balance_after: user.coins });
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
        const config = (await manager.findOneByOrFail(SlotSettingsEntity, { id: 1 })).rules ?? defaultRules;
        if (user.coins >= config.bets[0]) return throwHttpError(422, 'REFILL_NOT_ALLOWED', '無料補充は最小ベット未満のときに利用できます。');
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
      ...p.info, emoji: p.emoji, flag: p.flag, goal: p.goal, current: p.initial_amount + (donations[p.id] ?? 0),
      currentIncludesContribution: true, selfReturnRate: p.return_percent / 100, luckStars: p.luck_stars }));
  }

  async rankings(user: User, manager = this.dataSource.manager, period = 'all') {
    if (period === 'week' || period === 'month') {
      const start = new Date(jstDay() + 'T00:00:00Z');
      start.setUTCDate(period === 'month' ? 1 : start.getUTCDate() - (start.getUTCDay() + 6) % 7);
      const rows = await manager.query(`SELECT * FROM (
        SELECT u.id, u.name, COALESCE(SUM(s.donation),0) AS amount,
          ROW_NUMBER() OVER (ORDER BY COALESCE(SUM(s.donation),0) DESC,u.id) AS position_no
        FROM users u LEFT JOIN spin_logs s ON u.id=s.user_id AND s.created_at >= ?
        GROUP BY u.id,u.name
      ) r WHERE position_no <= 10 OR id = ? ORDER BY position_no`, [new Date(start.getTime() - 32400000),user.id]);
      return rows.map((r: {id:number; name:string; amount:string; position_no:number}) => ({
        rank:Number(r.position_no),name:r.name,totalDonation:Number(r.amount),avatar:'',isYou:r.id === user.id }));
    }
    const users = manager.getRepository(UserEntity);
    const leaders = await users.find({ order: { total_donated: 'DESC', id: 'ASC' }, take: 10 });
    const entry = (player: User, rank: number) => ({ rank, name: player.name, totalDonation: player.total_donated, avatar: player.arcade?.avatar ?? '', isYou: player.id === user.id });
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
    const settings = await manager.findOneByOrFail(SlotSettingsEntity, { id:1 });
    const rules = settings.rules ?? defaultRules;
    const player = { ...newPlayer(), ...user.arcade };
    const friends = player.friends.length ? await manager.findBy(UserEntity,{ id: In(player.friends), is_suspended:false }) : [];
    const eventTotal = Number((await manager.query('SELECT SUM(total_donated) AS amount FROM users'))[0].amount);
    return { rules, weights: settings.weights, day: jstDay(), eventTotal: Math.max(0,eventTotal-rules.baseline),
      friendCode: user.friend_code, friends: friends.map(f => ({ id:f.id,name:f.name,avatar:f.arcade?.avatar ?? '🌱',total:f.total_donated,title:f.arcade?.title ?? '' })),
      profile: { isAdmin:user.is_admin, id: user.id, name: user.name, email: user.email, isGuest: user.is_guest }, version: user.version,
      state: { player, coins: user.coins, totalDonated: user.total_donated, totalSpins: user.total_spins, totalWins: user.total_wins,
        donationsByProject: await this.donations(manager, user.id), slotLogs: logs.map(formatSpinLog) },
      projects: await this.projects(manager), rankings: await this.rankings(user, manager), history: (await this.makeReport(user, manager, DEFAULT_REPORT_TIMEZONE)).history };
  }
}
