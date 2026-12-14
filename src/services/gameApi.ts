import type { GameState } from './gameState';
import type { DonationProject, RankingEntry } from './mockData';
import type { SpinResult } from './slotEngine';

export interface PlayerProfile { isAdmin?: boolean; id: number; name: string; email: string | null; isGuest: boolean }
import type { Rules } from '../../server/src/arcade';
export interface ApiSnapshot {
  rules?: Rules; weights?: Record<string,number>; day?: string; eventTotal?: number;
  friendCode?: string; friends?: {id:number;name:string;avatar:string;total:number;title:string}[];
  profile: PlayerProfile; version: number; state: GameState; projects: DonationProject[];
  rankings: RankingEntry[]; history: { date: string; amount: number }[];
}
interface PendingAction { requestId: string; type: 'spin' | 'refill'; ownerId?: number; free?: boolean; bet?: number; projectId?: string }
interface SavedSession { token: string; installationKey: string; userId?: number }
interface Credential { token: string; userId: number }
interface KeyValueStore { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<unknown> }
export class GameApiError extends Error {
  constructor(message: string, readonly status = 0, readonly code = 'NETWORK_ERROR') { super(message); }
}

export function createGameApi({ baseUrl, store, uuid, transport = fetch }: {
  baseUrl: string; store: KeyValueStore; uuid: () => string; transport?: typeof fetch;
}) {
  const url = baseUrl.replace(/\/+$/, '');
  const key = `spinforgood.api.${encodeURIComponent(url)}`;
  let session: SavedSession | undefined;
  let authentication: Promise<void> | null = null;
  let loading: Promise<ApiSnapshot> | null = null;
  const readSession = async () => {
    const raw = await store.getItem(`${key}.session`);
    session = raw ? JSON.parse(raw) : undefined;
  };
  const saveSession = async (value: SavedSession) => {
    await store.setItem(`${key}.session`, JSON.stringify(value));
    session = value;
  };
  async function request<T>(path: string, body?: unknown, authenticated = true, token = session?.token): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await transport(`${url}${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json',
          ...(authenticated && token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body), signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new GameApiError(data.message ?? '通信を完了できませんでした。', response.status, data.code);
      return data as T;
    } catch (error) {
      if (error instanceof GameApiError) throw error;
      throw new GameApiError('サーバーに接続できません。接続を確認して、もう一度お試しください。');
    } finally { clearTimeout(timer); }
  }
  async function authenticateOnce() {
    await readSession();
    if (session?.token) return;
    const installationKey = session?.installationKey || uuid();
    await saveSession({ token: '', installationKey });
    const result = await request<Credential>('/auth/guest', { installationKey }, false);
    await saveSession({ token: result.token, userId: result.userId, installationKey });
  }
  function authenticate() {
    authentication ??= authenticateOnce().finally(() => { authentication = null; });
    return authentication;
  }
  function hydrate(snapshot: ApiSnapshot): ApiSnapshot {
    return { ...snapshot, state: { ...snapshot.state,
      slotLogs: snapshot.state.slotLogs.map(log => ({ ...log, timestamp: new Date(log.timestamp) })) } };
  }
  async function sendAction(action: PendingAction) {
    if (action.ownerId !== undefined && action.ownerId !== session?.userId) {
      throw new GameApiError('前の操作を確認するため、元のアカウントでログインしてください。', 0, 'PENDING_ACCOUNT');
    }
    try {
      const result = await request<{ snapshot: ApiSnapshot; result?: SpinResult }>(
        action.type === 'spin' ? '/spins' : '/me/refills', action,
      );
      await store.setItem(`${key}.pending`, '');
      return { ...result, snapshot: hydrate(result.snapshot) };
    } catch (error) {
      if (error instanceof GameApiError && [409, 422].includes(error.status)) await store.setItem(`${key}.pending`, '');
      throw error;
    }
  }
  async function load(): Promise<ApiSnapshot> {
    if (loading) return loading;
    loading = (async () => {
      await authenticate();
      let snapshot = hydrate(await request<ApiSnapshot>('/me'));
      await saveSession({ ...session!, userId: snapshot.profile.id });
      const raw = await store.getItem(`${key}.pending`);
      if (raw) {
        try { await sendAction(JSON.parse(raw)); }
        catch (error) {
          if (!(error instanceof GameApiError && [409, 422].includes(error.status))) throw error;
        }
        snapshot = hydrate(await request<ApiSnapshot>('/me'));
      }
      return snapshot;
    })().finally(() => { loading = null; });
    return loading;
  }
  async function mutate(type: PendingAction['type'], fields: Pick<PendingAction, 'bet' | 'projectId' | 'free'> = {}) {
    const raw = await store.getItem(`${key}.pending`);
    const pending: PendingAction | null = raw ? JSON.parse(raw) : null;
    if (pending && (pending.type !== type || Boolean(pending.free) !== Boolean(fields.free) || pending.bet !== fields.bet || pending.projectId !== fields.projectId)) {
      throw new GameApiError('前の操作の結果を確認するため、プレイデータを更新してください。', 0, 'PENDING_ACTION');
    }
    const action: PendingAction = pending ?? { requestId: uuid(), type, ownerId: session?.userId, ...fields };
    await store.setItem(`${key}.pending`, JSON.stringify(action));
    return sendAction(action);
  }
  async function acceptCredential(result: Credential) {
    const raw = await store.getItem(`${key}.pending`);
    const pending: PendingAction | null = raw ? JSON.parse(raw) : null;
    if (pending && (pending.ownerId ?? session?.userId) !== result.userId) {
      await request('/auth/logout', {}, true, result.token);
      throw new GameApiError('未確認のプレイがあります。元のアカウントでログインしてから切り替えてください。', 0, 'PENDING_ACCOUNT');
    }
    const previous = session;
    await saveSession({ token: result.token, installationKey: '', userId: result.userId });
    try { return await load(); }
    catch (error) {
      // Keep the displayed account and stored credential together if loading the new player fails.
      await saveSession(previous ?? { token: '', installationKey: '' });
      throw error;
    }
  }
  return {
    load,
    async guest() {
      try { return await load(); }
      catch (error) {
        if (!(error instanceof GameApiError && error.status === 401)) throw error;
        if (await store.getItem(`${key}.pending`)) {
          throw new GameApiError('未確認のプレイがあります。元のアカウントでログインしてください。', 0, 'PENDING_ACCOUNT');
        }
        await saveSession({ token: '', installationKey: '' });
        return load();
      }
    },
    async restore() {
      await readSession();
      return session?.token ? load() : null;
    },
    spin: (bet: number, projectId: string, free = false) => mutate('spin', { bet, projectId, ...(free ? {free:true} : {}) }),
    async arcade(action: string, value: string, version: number) {
      if (await store.getItem(`${key}.pending`)) throw new GameApiError('先にプレイデータを更新してください。');
      return hydrate(await request<ApiSnapshot>('/me/arcade',{ action,value,version }));
    },
    async rankings(period:string) { return (await request<{data:RankingEntry[]}>('/rankings?period='+period)).data; },
    async recovery(password:string) { return (await request<{code:string}>('/auth/recovery',{password})).code; },
    reset: (email:string, code:string,password:string,confirmation:string) => request('/auth/reset',{email,code,password,password_confirmation:confirmation},false),
    providers: () => request<string[]>('/auth/providers',undefined,false),
    async social(code:string) {
      await readSession();
      return acceptCredential(await request<Credential>('/auth/exchange',{code},false));
    },
    refill: () => mutate('refill'),
    async register(name: string, email: string, password: string, confirmation = password) {
      await request('/auth/register', { name, email, password, password_confirmation: confirmation });
      return load();
    },
    async signup(name: string, email: string, password: string, confirmation: string) {
      await readSession();
      if (await store.getItem(`${key}.pending`)) throw new GameApiError('未確認のプレイがあります。元のアカウントでログインしてください。', 0, 'PENDING_ACCOUNT');
      return acceptCredential(await request<Credential>('/auth/signup', { name, email, password, password_confirmation: confirmation }, false));
    },
    async login(email: string, password: string) {
      await readSession();
      return acceptCredential(await request<Credential>('/auth/login', { email, password, deviceName: 'SpinForGood' }, false));
    },
    async logout() {
      const raw = await store.getItem(`${key}.pending`);
      if (raw) await sendAction(JSON.parse(raw));
      try { await request('/auth/logout', {}); }
      catch (error) { if (!(error instanceof GameApiError && error.status === 401)) throw error; }
      await saveSession({ token: '', installationKey: '' });
    },
  };
}
