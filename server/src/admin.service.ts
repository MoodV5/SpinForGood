import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { DataSource, EntityManager, LessThan } from 'typeorm';
import { findUserCredentialsByEmail, sha256, isDuplicateKeyError, readEmailAddress, throwHttpError, invalidInput, readInteger, findUserForUpdate, verifyPassword, validateNewPassword, hashPassword, generateTokenSecret, readText, LARAVEL_USER_TOKEN_TYPE, runTransactionWithRetry, readUuid } from './auth.service';
import { AdminAuditLogEntity, CoinTransactionEntity, AdminSessionEntity, SlotSettingsEntity, SpinLogEntity, AccessTokenEntity, User, UserEntity } from './data-source';
import { defaultRules, jstDay } from './arcade';
import { ProjectEntity } from './data-source';
import { MAX_SYMBOL_WEIGHT, SLOT_SYMBOLS } from './slot-engine';

export const ADMIN_SESSION_MAX_AGE = 2 * 60 * 60 * 1000;
export const isTokenSecret = (value: string) => /^[A-Za-z0-9_-]{43}$/.test(value);
type RequestBody = Record<string, unknown>;

export async function recordAdminAction(manager: EntityManager, adminId: number, userId: number, action: string, reason: string, details: object = {}) {
  await manager.insert(AdminAuditLogEntity, { admin_id: adminId, user_id: userId, action, reason, details });
}
export async function resetAdminCredentials(manager: EntityManager, user: User, fields: { name: string; email: string; password: string }, reason: string) {
  if (!user.is_admin || user.is_guest) return invalidInput('管理者アカウントを選択してください。');
  const before = { name: user.name, email: user.email };
  await manager.update(UserEntity, user.id, { ...fields, is_suspended: false, installation_hash: null, email_verified_at: null,
    admin_auth_version: user.admin_auth_version + 1, version: user.version + 1 });
  await manager.delete(AdminSessionEntity, { user_id: user.id });
  await manager.delete(AccessTokenEntity, { tokenable_type: LARAVEL_USER_TOKEN_TYPE, tokenable_id: user.id });
  await recordAdminAction(manager, user.id, user.id, 'admin_credentials_reset', reason, { before, after: { name: fields.name, email: fields.email } });
}

@Injectable()
export class AdminService {
  constructor(private readonly dataSource: DataSource) {}

  async revokeSession(secret: string): Promise<void> {
    await this.dataSource.manager.delete(AdminSessionEntity, { token: sha256(secret) });
  }

  async session(secret: string): Promise<User | null> {
    if (!isTokenSecret(secret)) return null;
    const session = await this.dataSource.manager.findOneBy(AdminSessionEntity, { token: sha256(secret) });
    if (!session || session.expires_at <= new Date()) return null;
    const user = await this.dataSource.manager.findOneBy(UserEntity, { id: session.user_id, is_admin: true, is_guest: false, is_suspended: false });
    return user && user.admin_auth_version === session.auth_version ? user : null;
  }

  async login(body: RequestBody, previous: string) {
    const address = readEmailAddress(body.email);
    const password = readText(body.password, 'パスワード', 128, false);
    const user = await findUserCredentialsByEmail(this.dataSource.manager, address);
    if (!await verifyPassword(password, user?.password) || !user?.is_admin || user.is_guest || user.is_suspended) {
      return invalidInput('メールアドレスまたはパスワードを確認してください。管理者アカウントが必要です。');
    }
    const token = generateTokenSecret();
    await runTransactionWithRetry(this.dataSource, async manager => {
      const current = await findUserForUpdate(manager, user.id, true);
      if (current.password !== user.password || current.email !== address || !current.is_admin || current.is_guest || current.is_suspended) return invalidInput('ログインをやり直してください。');
      if (isTokenSecret(previous)) await manager.delete(AdminSessionEntity, { token: sha256(previous) });
      await manager.delete(AdminSessionEntity, { expires_at: LessThan(new Date()) });
      await manager.insert(AdminSessionEntity, { token: sha256(token), user_id: current.id, auth_version: current.admin_auth_version, expires_at: new Date(Date.now() + ADMIN_SESSION_MAX_AGE) });
    });
    return token;
  }

  async slotSettings() {
    const { weights, version, rules } = await this.dataSource.manager.findOneByOrFail(SlotSettingsEntity, { id: 1 });
    const total = SLOT_SYMBOLS.reduce((sum, s) => sum + weights[s.id], 0);
    const projects = await this.dataSource.manager.find(ProjectEntity, { order: { id:'ASC' } });
    return { projects, rules: rules ?? defaultRules, weights, version, total, symbols: SLOT_SYMBOLS, maxWeight: MAX_SYMBOL_WEIGHT };
  }

  async updateSlotSettings(actor: User, body: RequestBody) {
    const version = readInteger(body.version, '設定のバージョン');
    const reason = readText(body.reason, '変更理由', 300);
    const weights = Object.fromEntries(SLOT_SYMBOLS.map(s => [s.id, readInteger(body[s.id], s.name + 'の重み', 0, MAX_SYMBOL_WEIGHT)]));
    if (!Object.values(weights).some(value => value > 0)) return invalidInput('少なくとも1つの絵柄の重みを1以上にしてください。');
    await runTransactionWithRetry(this.dataSource, async manager => {
      const admin = await findUserForUpdate(manager, actor.id);
      if (!admin.is_admin || admin.is_guest || admin.is_suspended || admin.admin_auth_version !== actor.admin_auth_version) {
        return throwHttpError(403, 'FORBIDDEN', '管理者でログインしてください。');
      }
      const current = await manager.findOneOrFail(SlotSettingsEntity, { where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
      if (current.version !== version) return throwHttpError(409, 'STALE_SETTINGS', '別の操作で設定が変更されました。最新の値を表示しています。');
      const before = current.rules ?? defaultRules;
      const bets = body.bets === undefined ? before.bets : readText(body.bets,'ベット額',100).split(/[,、，\s]+/).map(n => readInteger(n,'ベット額',1,1000)).sort((a,b) => a-b);
      if (bets.length > 10 || new Set(bets).size !== bets.length) return invalidInput('ベットは重複なしで10種類までです。');
      const multipliers = SLOT_SYMBOLS.map((s,i) => readInteger(body['mult_'+s.id] ?? before.multipliers[i],s.name+'の倍率',1,999));
      const rules = { ...before,bets,multipliers };
      if (SLOT_SYMBOLS.every(s=>weights[s.id]===current.weights[s.id]) && bets.join()===before.bets.join() && multipliers.join()===before.multipliers.join()) {
        return invalidInput('設定が変更されていません。');
      }
      await manager.update(SlotSettingsEntity, 1, { version: version + 1, weights, rules });
      await recordAdminAction(manager, admin.id, admin.id, 'slot_weights_updated', reason,
        { version: version + 1, before: { weights:current.weights,bets:before.bets,multipliers:before.multipliers }, after: { weights,bets,multipliers } });
    });
  }

  async consoleData() {
    const [stats] = await this.dataSource.query(`SELECT COUNT(*) AS users, SUM(coins) AS coins,
      SUM(total_spins) AS spins, SUM(total_donated) AS donated FROM users`);
    const daily = await this.dataSource.query(`SELECT DATE_FORMAT(created_at + INTERVAL 9 HOUR, '%Y-%m-%d') AS day,
      COUNT(DISTINCT user_id) AS players, COUNT(*) AS spins, SUM(donation) AS donated
      FROM spin_logs WHERE created_at >= ? GROUP BY day ORDER BY day DESC`, [new Date(Date.parse(jstDay()+'T00:00:00+09:00')-13*86400000)]);
    return { ...await this.slotSettings(), stats, daily };
  }

  async operate(actor: User, body: RequestBody) {
    const version = readInteger(body.version, 'バージョン');
    const reason = readText(body.reason,'変更理由',300);
    const optional = (key:string, max=300) => body[key] ? readText(body[key],key,max) : '';
    await runTransactionWithRetry(this.dataSource, async manager => {
      const admin = await findUserForUpdate(manager,actor.id);
      if (!admin.is_admin || admin.is_suspended || admin.is_guest || admin.admin_auth_version !== actor.admin_auth_version) return throwHttpError(403,'FORBIDDEN','ログインし直してください。');
      const current = await manager.findOneOrFail(SlotSettingsEntity,{where:{id:1}, lock:{mode:'pessimistic_write'}});
      if (current.version !== version) return throwHttpError(409,'STALE','設定を再読み込みしてください。');
      const before = current.rules ?? defaultRules;
      const rules = { ...before };
      let details: object;
      if (body.operation === 'project') {
        const id = readInteger(body.id,'支援先',0);
        const previous = id ? await manager.findOneBy(ProjectEntity,{id}) : null;
        if (id && !previous) return invalidInput('支援先が見つかりません。');
        const photo = optional('photo',1000);
        if (photo && (!URL.canParse(photo) || new URL(photo).protocol !== 'https:')) return invalidInput('写真はHTTPSのURLを指定してください。');
        const win = body.win === '' ? undefined : readInteger(body.win,'当選率',0,100);
        const percent = readInteger(body.donation,'寄付率',0,100);
        const fields = {name:readText(body.name,'名称',80),country:readText(body.country,'国',40),region:readText(body.region,'地域',40),
          description:readText(body.description,'説明',1000),goal:readInteger(body.goal,'目標',1,1000000000),
          return_percent:100-percent, is_active:body.active === '1', luck_stars: Math.max(1,Math.ceil((win ?? (10+percent*0.8))/20)),
          info:{ win, photo, report:optional('report',1000),unit:optional('unit',40),cost:readInteger(body.cost,'換算単価',1,10000000) } };
        if (previous) await manager.update(ProjectEntity,id,fields);
        else await manager.insert(ProjectEntity,{ ...fields,flag:'🌍',emoji:'🌱',initial_amount:0 });
        details = { before:previous, after:fields };
      } else if (body.operation === 'publish') {
        rules.notice = optional('notice',600);
        rules.sponsor = optional('sponsor',80);
        rules.maintenance = body.maintenance === '1';
        rules.event = optional('event',80);
        rules.goal = readInteger(body.goal,'目標',1,1000000000);
        if (body.restart === '1') rules.baseline = Number((await manager.query('SELECT SUM(total_donated) AS n FROM users'))[0].n);
        if (body.distribute === '1') {
          rules.giftId = randomUUID();
          rules.giftName = readText(body.giftName,'プレゼント名',80);
          rules.gift = readInteger(body.gift,'配布数',1,10000);
        } else if (body.stopGift === '1') { rules.gift = 0; rules.giftId = ''; }
        details = { before, after:rules };
      } else return invalidInput('操作を確認してください。');
      await manager.update(SlotSettingsEntity,1,{ version:version+1,rules });
      await recordAdminAction(manager,actor.id,actor.id,body.operation === 'project' ? 'project_updated' : 'published',reason,details);
    });
  }

  async directory(query: Request['query']) {
    const searchText = typeof query.q === 'string' ? query.q.trim().slice(0, 100) : '';
    const type = typeof query.type === 'string' ? query.type : '';
    const status = typeof query.status === 'string' ? query.status : '';
    const sort = typeof query.sort === 'string' ? query.sort : '';
    const page = readInteger(query.page ?? 1, 'ページ', 1, 1_000_000);
    const users = this.dataSource.getRepository(UserEntity);
    const filter = users.createQueryBuilder('u');
    if (searchText) filter.andWhere('(u.name LIKE :q OR u.email LIKE :q OR CAST(u.id AS CHAR) = :id)', { q: '%' + searchText + '%', id: searchText });
    if (type === 'admin') filter.andWhere('u.is_admin = true');
    if (type === 'guest' || type === 'registered') filter.andWhere('u.is_guest = :isGuest', { isGuest: type === 'guest' });
    if (status === 'active' || status === 'suspended') filter.andWhere('u.is_suspended = :suspended', { suspended: status === 'suspended' });
    const sortBy = new Map([['coins', 'coins'], ['donated', 'total_donated'], ['spins', 'total_spins']]).get(sort) ?? 'id';
    const [rows, total] = await filter.orderBy('u.' + sortBy, 'DESC').addOrderBy('u.id', 'DESC').skip((page - 1) * 20).take(20).getManyAndCount();
    const stats = await users.createQueryBuilder('u').select('COUNT(*)', 'total').addSelect('SUM(u.is_guest)', 'guests')
      .addSelect('SUM(u.is_suspended)', 'suspended').addSelect('SUM(u.total_spins)', 'spins').addSelect('SUM(u.total_donated)', 'donated').getRawOne<Record<string, string>>();
    const filters = { q: searchText, type, status, sort };
    return { rows, total, page, pages: Math.max(1, Math.ceil(total / 20)), stats, filters, queryString: new URLSearchParams(filters).toString() };
  }

  async detail(id: number, query: Request['query']) {
    const manager = this.dataSource.manager;
    const user = await manager.findOneBy(UserEntity, { id }) ?? throwHttpError(404, 'USER_NOT_FOUND', 'ユーザーが見つかりません。');
    const names = ['spins', 'credits', 'audit'] as const;
    const [spinPage, coinPage, auditPage] = names.map(name => readInteger(query[name] ?? 1, 'ページ', 1, 1_000_000));
    const [spins, spinCount] = await manager.findAndCount(SpinLogEntity, { where: { user_id: id }, order: { sequence: 'DESC' }, skip: (spinPage - 1) * 10, take: 10 });
    const [credits, creditCount] = await manager.findAndCount(CoinTransactionEntity, { where: { user_id: id }, order: { id: 'DESC' }, skip: (coinPage - 1) * 10, take: 10 });
    const [auditRows, auditCount] = await manager.findAndCount(AdminAuditLogEntity, { where: { user_id: id }, order: { id: 'DESC' }, skip: (auditPage - 1) * 10, take: 10 });
    const audits = await this.auditNames(auditRows);
    const canDelete = !user.is_admin && !await manager.existsBy(AdminAuditLogEntity, { admin_id: id });
    return { user, canDelete, spins, credits, audits, spinPage, coinPage, auditPage, spinCount, creditCount, auditCount, requestId: randomUUID() };
  }

  async activity(page: number) {
    const [rows, total] = await this.dataSource.manager.findAndCount(AdminAuditLogEntity, { order: { id: 'DESC' }, skip: (page - 1) * 20, take: 20 });
    return { audits: await this.auditNames(rows), page, pages: Math.max(1, Math.ceil(total / 20)), total };
  }

  private async auditNames<T extends { admin_id: number; user_id: number }>(rows: T[]) {
    const ids = [...new Set(rows.flatMap(row => [row.admin_id, row.user_id]))];
    const users = ids.length ? await this.dataSource.getRepository(UserEntity).createQueryBuilder('u').select(['u.id', 'u.name']).where('u.id IN (:...ids)', { ids }).getMany() : [];
    const names = new Map(users.map(user => [user.id, user.name]));
    return rows.map(row => ({ ...row, administrator: names.get(row.admin_id) ?? '#' + row.admin_id, subject: names.get(row.user_id) }));
  }

  async modify(actor: User, id: number, action: string, body: RequestBody) {
    const version = readInteger(body.version, 'データのバージョン', 0);
    const reason = readText(body.reason, '変更理由', 300);
    try {
      await runTransactionWithRetry(this.dataSource, async manager => {
        const admin = await findUserForUpdate(manager, actor.id, action === 'delete');
        if (!admin.is_admin || admin.is_suspended || admin.admin_auth_version !== actor.admin_auth_version) return throwHttpError(403, 'FORBIDDEN', '管理者でログインしてください。');
        const user = await findUserForUpdate(manager, id);
        if (action === 'coins') {
          const requestId = readUuid(body.request_id);
          const amount = readInteger(body.amount, '調整する枚数', -1_000_000, 1_000_000);
          if (!amount || body.confirm_adjustment !== '1') return invalidInput('調整内容を確認してください。');
          const previous = await manager.findOneBy(CoinTransactionEntity, { user_id: id, request_id: requestId });
          if (previous) {
            const logged = await manager.getRepository(AdminAuditLogEntity).createQueryBuilder('a').where('a.user_id = :id AND a.admin_id = :admin AND a.action = :action AND a.reason = :reason', { id, admin: admin.id, action: 'coins_adjusted', reason })
              .andWhere("JSON_UNQUOTE(JSON_EXTRACT(a.details, '$.request_id')) = :requestId", { requestId }).getOne();
            if (previous.type === 'admin_adjustment' && previous.amount === amount && logged) return;
            return throwHttpError(409, 'REQUEST_MISMATCH', '同じ要求IDに異なる操作が指定されました。');
          }
          this.checkVersion(user, version);
          const balance = user.coins + amount;
          if (balance < 0 || balance > 1_000_000_000) return invalidInput('調整後の残高は0〜1,000,000,000枚にしてください。');
          await manager.update(UserEntity, id, { coins: balance, version: version + 1 });
          await manager.insert(CoinTransactionEntity, { user_id: id, request_id: requestId, type: 'admin_adjustment', amount, balance_after: balance });
          await recordAdminAction(manager, admin.id, id, 'coins_adjusted', reason, { amount, before: user.coins, after: balance, request_id: requestId });
          return;
        }
        this.checkVersion(user, version);
        if (user.is_admin) return invalidInput('管理者アカウントは本人の管理者設定から変更してください。');
        if (action === 'profile') {
          const name = readText(body.name, '表示名', 40);
          const address = user.is_guest ? null : readEmailAddress(body.email);
          if (user.is_guest && body.email) return invalidInput('ゲストのメールアドレスはアプリの新規登録から設定してください。');
          await manager.update(UserEntity, id, { name, email: address, ...(user.email !== address ? {recovery:null}:{}), email_verified_at: user.email === address ? user.email_verified_at : null, version: version + 1 });
          await recordAdminAction(manager, admin.id, id, 'profile_updated', reason, { before: { name: user.name, email: user.email }, after: { name, email: address } });
        } else if (action === 'status') {
          if (!['0', '1'].includes(String(body.suspended)) || body.confirm_status !== '1') return invalidInput('利用状態を確認してください。');
          const suspended = body.suspended === '1';
          await manager.update(UserEntity, id, { is_suspended: suspended, version: version + 1 });
          await recordAdminAction(manager, admin.id, id, suspended ? 'suspended' : 'reactivated', reason, { before: user.is_suspended, after: suspended });
        } else {
          if (body.confirm_deletion !== '1' || readInteger(body.confirm_user_id, '確認用ID') !== id) return invalidInput('確認用IDが削除対象のユーザーIDと一致しません。');
          if (!await verifyPassword(readText(body.current_password, '現在の管理者のパスワード', 128, false), admin.password)) return invalidInput('ログイン中の管理者のパスワードが一致しません。');
          if (await manager.existsBy(AdminAuditLogEntity, { admin_id: id })) return invalidInput('管理者の操作記録があるアカウントは削除できません。');
          await recordAdminAction(manager, admin.id, id, 'user_deleted', reason, { deleted_user_id: id, coins: user.coins, total_spins: user.total_spins, total_donated: user.total_donated });
          await manager.delete(AccessTokenEntity, { tokenable_type: LARAVEL_USER_TOKEN_TYPE, tokenable_id: id });
          await manager.delete(UserEntity, id);
        }
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) return invalidInput('このメールアドレスは別のユーザーが使用しています。');
      throw error;
    }
  }

  async changeAccount(actor: User, body: RequestBody) {
    const fields = { name: readText(body.name, '表示名', 40), email: readEmailAddress(body.email),
      password: await hashPassword(validateNewPassword(body.password, body.password_confirmation)) };
    const current = readText(body.current_password, '現在のパスワード', 128, false);
    const reason = readText(body.reason, '変更理由', 300);
    try {
      await runTransactionWithRetry(this.dataSource, async manager => {
        const admin = await findUserForUpdate(manager, actor.id, true);
        this.checkVersion(admin, readInteger(body.version, 'データのバージョン', 0));
        if (admin.is_suspended || admin.admin_auth_version !== actor.admin_auth_version || !await verifyPassword(current, admin.password)) return invalidInput('現在のパスワードを確認してください。');
        await resetAdminCredentials(manager, admin, fields, reason);
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) return invalidInput('このメールアドレスは別のユーザーが使用しています。');
      throw error;
    }
  }

  private checkVersion(user: User, version: number) {
    if (user.version !== version) invalidInput('データが更新されています。ページを再読み込みしてください。');
  }
}
