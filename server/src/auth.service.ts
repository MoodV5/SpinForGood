import { HttpException, Injectable } from '@nestjs/common';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { compare } from 'bcryptjs';
import { DataSource, EntityManager } from 'typeorm';
import { CoinTransactionEntity, Token, AccessTokenEntity, User, UserEntity } from './data-source';

export const LARAVEL_USER_TOKEN_TYPE = 'App\\Models\\User';
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
export const generateTokenSecret = () => randomBytes(32).toString('base64url');
export const throwHttpError = (status: number, code: string, message: string): never => {
  throw new HttpException({ code, message }, status);
};
export function invalidInput(message: string): never {
  return throwHttpError(422, 'VALIDATION_ERROR', message);
}
export function readText(value: unknown, label: string, max: number, trim = true): string {
  if (typeof value !== 'string') return invalidInput(label + 'を入力してください。');
  const result = trim ? value.trim() : value;
  if (!result.length || [...result].length > max) return invalidInput(label + 'の長さを確認してください。');
  return result;
}
export function readEmailAddress(value: unknown): string {
  const address = readText(value, 'メールアドレス', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return invalidInput('有効なメールアドレスを入力してください。');
  return address;
}
export function readInteger(value: unknown, label: string, min = 1, max = Number.MAX_SAFE_INTEGER): number {
  const number = typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isSafeInteger(number) || number < min || number > max) return invalidInput(label + 'を確認してください。');
  return number;
}
export function readUuid(value: unknown): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return invalidInput('要求IDを確認してください。');
  return value.toLowerCase();
}
export function validateNewPassword(value: unknown, confirmation: unknown): string {
  const password = readText(value, 'パスワード', 128, false);
  if ([...password].length < 10) return invalidInput('パスワードは10文字以上で入力してください。');
  if (password !== confirmation) return invalidInput('確認用のパスワードが一致しません。');
  return password;
}

const derive = promisify(scrypt);
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64) as Buffer;
  return 'scrypt:' + salt + ':' + key.toString('hex');
}
export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (stored && /^\$2[aby]\$/.test(stored)) return compare(password, stored);
  const record = stored?.match(/^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/);
  const key = await derive(password, record?.[1] ?? '00000000000000000000000000000000', 64) as Buffer;
  return Boolean(record && timingSafeEqual(key, Buffer.from(record[2], 'hex')));
}
export function isDuplicateKeyError(error: unknown): boolean {
  return (error as { code?: string })?.code === 'ER_DUP_ENTRY';
}
export async function runTransactionWithRetry<T>(dataSource: DataSource, work: (manager: EntityManager) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await dataSource.transaction('READ COMMITTED', work);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (attempt >= 3 || !['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(code ?? '')) throw error;
    }
  }
}
export function assertPlayerIsActive(user: User): void {
  if (user.is_suspended) throwHttpError(403, 'ACCOUNT_SUSPENDED', 'このアカウントは利用停止中です。');
}
export async function findUserForUpdate(manager: EntityManager, id: number, withPassword = false): Promise<User> {
  const query = manager.getRepository(UserEntity).createQueryBuilder('u').where('u.id = :id', { id }).setLock('pessimistic_write');
  if (withPassword) query.addSelect('u.password');
  return await query.getOne() ?? throwHttpError(404, 'USER_NOT_FOUND', 'ユーザーが見つかりません。');
}
export async function createPlayer(manager: EntityManager, values: Partial<User>): Promise<User> {
  const users = manager.getRepository(UserEntity);
  const user = await users.save(users.create({ coins: 1000, ...values }));
  await manager.insert(CoinTransactionEntity, { user_id: user.id, request_id: randomUUID(), type: 'initial', amount: 1000, balance_after: 1000 });
  return user;
}
export const findUserCredentialsByEmail = (manager: EntityManager, address: string) => manager.getRepository(UserEntity)
  .createQueryBuilder('u').addSelect('u.password').where('u.email = :address', { address }).getOne();

type RequestBody = Record<string, unknown>;

@Injectable()
export class AuthService {
  constructor(private readonly dataSource: DataSource) {}

  async authenticate(header: string | undefined, allowSuspended = false): Promise<{ user: User; token: Token }> {
    const parts = header?.match(/^Bearer ([1-9]\d{0,15})\|([A-Za-z0-9_-]{20,128})$/i);
    if (!parts) return throwHttpError(401, 'UNAUTHENTICATED', 'ログインしてください。');
    const token = await this.dataSource.manager.findOneBy(AccessTokenEntity, { id: Number(parts[1]), token: sha256(parts[2]), tokenable_type: LARAVEL_USER_TOKEN_TYPE });
    if (!token || (token.expires_at && token.expires_at <= new Date())) return throwHttpError(401, 'UNAUTHENTICATED', 'ログインしてください。');
    const user = await this.dataSource.manager.findOneBy(UserEntity, { id: token.tokenable_id });
    if (!user) return throwHttpError(401, 'UNAUTHENTICATED', 'ログインしてください。');
    if (!allowSuspended) assertPlayerIsActive(user);
    return { user, token };
  }

  private async issue(manager: EntityManager, user: User, name: string) {
    const secret = generateTokenSecret();
    const repo = manager.getRepository(AccessTokenEntity);
    const token = await repo.save(repo.create({ tokenable_type: LARAVEL_USER_TOKEN_TYPE, tokenable_id: user.id, token: sha256(secret), name }));
    return { token: token.id + '|' + secret, userId: user.id };
  }

  async guest(body: RequestBody) {
    const installation_hash = sha256(readUuid(body.installationKey));
    return runTransactionWithRetry(this.dataSource, async manager => {
      const users = manager.getRepository(UserEntity);
      let guest = await users.findOneBy({ installation_hash });
      if (!guest) {
        try {
          guest = await createPlayer(manager, { name: 'ゲスト', installation_hash });
        } catch (error) {
          if (!isDuplicateKeyError(error)) throw error;
          guest = await users.findOneBy({ installation_hash });
          if (!guest) throw error;
        }
      }
      const user = await findUserForUpdate(manager, guest.id);
      assertPlayerIsActive(user);
      if (!user.is_guest) return throwHttpError(401, 'ALREADY_REGISTERED', '登録済みのアカウントにはメールアドレスとパスワードでログインしてください。');
      // Logout can clear the key between the lookup and the row lock.
      if (!await users.existsBy({ id: user.id, installation_hash })) return throwHttpError(401, 'UNAUTHENTICATED', 'ゲスト接続をやり直してください。');
      await manager.delete(AccessTokenEntity, { tokenable_type: LARAVEL_USER_TOKEN_TYPE, tokenable_id: user.id, name: 'installation' });
      return this.issue(manager, user, 'installation');
    });
  }

  async signup(body: RequestBody, actor?: User) {
    const name = readText(body.name, '表示名', 40);
    const address = readEmailAddress(body.email);
    const password = await hashPassword(validateNewPassword(body.password, body.password_confirmation));
    try {
      return await runTransactionWithRetry(this.dataSource, async manager => {
        if (!actor) {
          const user = await createPlayer(manager, { name, email: address, password, is_guest: false });
          return this.issue(manager, user, 'mobile');
        }
        const user = await findUserForUpdate(manager, actor.id);
        assertPlayerIsActive(user);
        if (!user.is_guest) return throwHttpError(409, 'ALREADY_REGISTERED', 'このアカウントは登録済みです。');
        await manager.update(UserEntity, user.id, { name, email: address, password, is_guest: false, version: user.version + 1 });
        return { message: 'アカウントを登録しました。' };
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) return invalidInput('このメールアドレスは登録済みです。ログインしてください。');
      throw error;
    }
  }

  async login(body: RequestBody) {
    const address = readEmailAddress(body.email);
    const password = readText(body.password, 'パスワード', 128, false);
    const deviceName = body.deviceName === undefined ? 'mobile' : readText(body.deviceName, '端末名', 80);
    const user = await findUserCredentialsByEmail(this.dataSource.manager, address);
    if (!await verifyPassword(password, user?.password) || !user) return throwHttpError(422, 'INVALID_CREDENTIALS', 'メールアドレスまたはパスワードが違います。');
    return runTransactionWithRetry(this.dataSource, async manager => {
      const current = await findUserForUpdate(manager, user.id, true);
      assertPlayerIsActive(current);
      if (user.password !== current.password || user.email !== current.email) return throwHttpError(422, 'INVALID_CREDENTIALS', 'メールアドレスまたはパスワードが違います。');
      return this.issue(manager, current, deviceName === 'installation' ? 'mobile' : deviceName);
    });
  }

  async exchange(value:unknown) {
    const digest = sha256(readText(value,'ログインコード',64));
    return runTransactionWithRetry(this.dataSource, async manager => {
      const [row] = await manager.query('SELECT identity_hash FROM login_codes WHERE digest=? AND expires_at>UTC_TIMESTAMP() FOR UPDATE',[digest]);
      if (!row) return invalidInput('ログインコードが無効です。');
      await manager.query('DELETE FROM login_codes WHERE digest=?',[digest]);
      const users = manager.getRepository(UserEntity);
      const existing = await users.findOne({where:{external_id:row.identity_hash},lock:{mode:'pessimistic_write'}});
      const user = existing ?? await createPlayer(manager,{name:'プレイヤー',is_guest:false,external_id:row.identity_hash});
      assertPlayerIsActive(user);
      return this.issue(manager,user,'mobile');
    });
  }

  async recovery(id:number, password:unknown) {
    const current = readText(password,'パスワード',128,false);
    return runTransactionWithRetry(this.dataSource, async manager => {
      const user = await findUserForUpdate(manager,id,true);
      assertPlayerIsActive(user);
      if (user.is_guest || user.is_admin || !await verifyPassword(current,user.password)) return invalidInput('一般アカウントの現在のパスワードを確認してください。');
      const code = generateTokenSecret();
      await manager.update(UserEntity,id,{ recovery:sha256(code) });
      return {code};
    });
  }

  async reset(body:RequestBody) {
    const email = readEmailAddress(body.email);
    const recovery = sha256(readText(body.code,'復旧コード',64));
    const password = await hashPassword(validateNewPassword(body.password,body.password_confirmation));
    return runTransactionWithRetry(this.dataSource, async manager => {
      const user = await manager.findOne(UserEntity,{ where:{email,recovery,is_guest:false,is_admin:false,is_suspended:false},lock:{mode:'pessimistic_write'} });
      if (!user) return invalidInput('メールアドレスまたは復旧コードが無効です。');
      await manager.update(UserEntity,user.id,{recovery:null,password,version:user.version+1});
      await manager.delete(AccessTokenEntity,{tokenable_type:LARAVEL_USER_TOKEN_TYPE,tokenable_id:user.id});
      return {ok:true};
    });
  }

  async logout(user: User, token: Token) {
    return runTransactionWithRetry(this.dataSource, async manager => {
      const current = await findUserForUpdate(manager, user.id);
      const deleted = await manager.delete(AccessTokenEntity, { id: token.id, token: token.token });
      if (deleted.affected && token.name === 'installation') await manager.update(UserEntity, current.id, { installation_hash: null });
      return { message: 'ログアウトしました。' };
    });
  }
}
