import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, AppState, StyleSheet, View } from 'react-native';
import { Text } from '../components/AppText';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { newPlayer, defaultRules, achievements, arcadeAction, jstDay, type Rules, type Player } from '../../server/src/arcade';
import { BET_OPTIONS, INITIAL_COINS } from '../constants/slotConfig';
import { COLORS } from '../constants/theme';
import { DONATION_PROJECTS, type DonationProject, type RankingEntry } from '../services/mockData';
import { spin, SpinResult } from '../services/slotEngine';
import { applySpin, createInitialState, GameState } from '../services/gameState';
import { createGameStorage } from '../services/gameStorage';
import { ArcadeButton, PixelHeart } from '../components/ArcadeUI';
import { gameApi } from '../services/gameApiClient';
import { GameApiError, type ApiSnapshot, type PlayerProfile } from '../services/gameApi';
import { AuthScreen } from '../screens/AuthScreen';

export type { SlotLog } from '../services/gameState';

interface GameContextType extends GameState {
  player: Player;
  rules: Rules;
  weights?: Record<string,number>;
  day: string;
  eventTotal: number;
  friends: NonNullable<ApiSnapshot['friends']>;
  friendCode?: string;
  action: (action: string,value?: string) => Promise<void>;
  backendEnabled: boolean;
  projects: DonationProject[];
  profile: PlayerProfile | null;
  rankings: RankingEntry[] | null;
  history: ApiSnapshot['history'] | null;
  playSpin: (bet: number, projectId: string) => Promise<SpinResult | null>;
  refillCoins: () => Promise<void>;
  refresh: () => Promise<void>;
  register: (name: string, email: string, password: string, confirmation: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const storage = createGameStorage(AsyncStorage);
const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState(createInitialState);
  const [remote, setRemote] = useState<ApiSnapshot | null>(null);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error' | 'auth'>('loading');
  const [today,setToday] = useState(jstDay);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const stateRef = useRef(state);
  const remoteRef = useRef<ApiSnapshot | null>(null);
  const busy = useRef(false);
  const ready = useRef(false);

  const adopt = useCallback((snapshot: ApiSnapshot) => {
    const previous = remoteRef.current;
    if (previous?.profile.id === snapshot.profile.id && previous.version > snapshot.version) return;
    remoteRef.current = snapshot;
    setRemote(snapshot);
    stateRef.current = snapshot.state;
    setState(snapshot.state);
  }, []);

  useEffect(() => {
    let cancelled = false;
    ready.current = false;
    const load = async () => {
      if (gameApi) {
        const snapshot = await gameApi.restore();
        if (!snapshot) return null;
        if (!cancelled) adopt(snapshot);
        return snapshot.state;
      }
      return storage.load();
    };
    load().then(saved => {
      if (cancelled) return;
      if (!saved) { setLoadStatus('auth'); return; }
      stateRef.current = saved;
      setState(saved);
      ready.current = true;
      setLoadStatus('ready');
    }).catch(error => {
      if (!cancelled) {
        setLoadError(gameApi && error instanceof Error ? error.message : '保存データを読み込めませんでした。');
        setLoadStatus(error instanceof GameApiError && error.status === 401 ? 'auth' : 'error');
      }
    });
    return () => { cancelled = true; ready.current = false; };
  }, [loadAttempt, adopt]);

  const playSpin = useCallback(async (bet: number, projectId: string) => {
    if (!ready.current || busy.current) return null;
    const project = (remoteRef.current?.projects ?? DONATION_PROJECTS).find(item => item.id === projectId);
    const free = Boolean(stateRef.current.player?.free);
    if (!project || !(remoteRef.current?.rules?.bets ?? BET_OPTIONS).includes(bet) || (!free && stateRef.current.coins < bet)) return null;
    busy.current = true;
    try {
      if (gameApi) {
        try {
          const response = await gameApi.spin(bet, projectId, free);
          adopt(response.snapshot);
          if (!response.result) throw new Error('抽選結果を確認できませんでした。再読み込みしてください。');
          return response.result;
        } catch (error) {
          if (error instanceof GameApiError && error.code === 'INSUFFICIENT_COINS') {
            adopt(await gameApi.load());
            return null;
          }
          if (error instanceof GameApiError && error.status === 422) adopt(await gameApi.load());
          throw error;
        }
      }
      const result = { ...spin(bet, project.selfReturnRate),free };
      const next = applySpin(stateRef.current, bet, project, result);
      await storage.save(next);
      stateRef.current = next;
      setState(next);
      return result;
    } finally { busy.current = false; }
  }, [adopt]);

  const refillCoins = useCallback(async () => {
    if (!ready.current || busy.current) return;
    busy.current = true;
    try {
      if (gameApi) { adopt((await gameApi.refill()).snapshot); return; }
      if (stateRef.current.coins >= BET_OPTIONS[0]) return;
      const next = { ...stateRef.current, coins: stateRef.current.coins + INITIAL_COINS };
      await storage.save(next);
      stateRef.current = next;
      setState(next);
    } finally { busy.current = false; }
  }, [adopt]);

  const action = useCallback(async (key: string, value = '') => {
    if (!ready.current || busy.current) throw new Error('少し待ってからお試しください。');
    busy.current = true;
    try {
      if (gameApi && remoteRef.current) {
        try { adopt(await gameApi.arcade(key,value,remoteRef.current.version)); }
        catch (e) {
          if (e instanceof GameApiError && e.status === 409) adopt(await gameApi.load());
          throw e;
        }
      } else {
        const current = stateRef.current;
        const player = { ...newPlayer(), ...current.player, owned: [...(current.player?.owned ?? [])] };
        const next = { ...current, player };
        if (key === 'name') {
          if (!value.trim() || value.length > 40) throw new Error('表示名を確認してください。');
          next.nickname = value.trim();
        } else {
          const projects = DONATION_PROJECTS.map(p => p.id);
          next.coins += arcadeAction(player,key,value,defaultRules,jstDay(),projects,
            achievements(player,current.totalDonated,projects,current.donationsByProject),Math.random);
        }
        await storage.save(next);
        stateRef.current = next;
        setState(next);
      }
    } finally { busy.current = false; }
  }, [adopt]);

  const refresh = useCallback(async () => {
    if (!gameApi || !ready.current || busy.current) return;
    busy.current = true;
    try { adopt(await gameApi.load()); } finally { busy.current = false; }
  }, [adopt]);

  useEffect(() => {
    if (loadStatus !== 'ready') return;
    const checkDay = () => {
      const now = jstDay();
      if (now === today || busy.current) return;
      setToday(now);
      void refresh().catch(() => setToday(today));
    };
    const timer = setInterval(checkDay,30000);
    const sub = AppState.addEventListener('change',status=>{ if(status==='active') checkDay(); });
    return ()=>{clearInterval(timer);sub.remove();};
  },[today,loadStatus,refresh]);

  const completeAuth = useCallback((snapshot: ApiSnapshot) => {
    adopt(snapshot);
    ready.current = true;
    setLoadError('');
    setLoadStatus('ready');
  }, [adopt]);

  const register = useCallback(async (name: string, email: string, password: string, confirmation: string) => {
    if (!gameApi || busy.current) throw new Error('しばらく待ってからお試しください。');
    busy.current = true;
    try {
      const snapshot = remoteRef.current?.profile.isGuest
        ? await gameApi.register(name, email, password, confirmation)
        : await gameApi.signup(name, email, password, confirmation);
      completeAuth(snapshot);
    } finally { busy.current = false; }
  }, [completeAuth]);

  const login = useCallback(async (email: string, password: string) => {
    if (!gameApi || busy.current) throw new Error('しばらく待ってからお試しください。');
    busy.current = true;
    try { completeAuth(await gameApi.login(email, password)); } finally { busy.current = false; }
  }, [completeAuth]);

  const continueAsGuest = useCallback(async () => {
    if (!gameApi || busy.current) return;
    busy.current = true;
    try { completeAuth(await gameApi.guest()); } finally { busy.current = false; }
  }, [completeAuth]);

  const logout = useCallback(async () => {
    if (!gameApi || busy.current) throw new Error('しばらく待ってからお試しください。');
    busy.current = true;
    try {
      await gameApi.logout();
      ready.current = false;
      remoteRef.current = null;
      setRemote(null);
      const initial = createInitialState();
      stateRef.current = initial;
      setState(initial);
      setLoadError('');
      setLoadStatus('auth');
    } finally { busy.current = false; }
  }, []);

  if (loadStatus === 'auth') {
    return <AuthScreen onSocial={async code => {
      if (!gameApi || busy.current) return;
      busy.current = true;
      try { completeAuth(await gameApi.social(code)); } finally { busy.current = false; }
    }} onLogin={login} onRegister={register} onGuest={continueAsGuest}
      notice={loadError ? 'もう一度ログインしてください。プレイデータはサーバーに保存されています。' : ''} />;
  }

  if (loadStatus !== 'ready') {
    return <View style={styles.loading}>
      <PixelHeart size={44} />
      <Text style={styles.title}>SpinForGood</Text>
      {loadStatus === 'loading'
        ? <><ActivityIndicator color={COLORS.amber} /><Text style={styles.message}>プレイデータを読み込み中…</Text></>
        : <><Text style={styles.message}>{loadError} 再読み込みをお試しください。</Text>
          <ArcadeButton title="再読み込み" icon="refresh" onPress={() => { setLoadStatus('loading'); setLoadAttempt(value => value + 1); }} />
          {gameApi && <ArcadeButton title="ログイン画面へ" icon="log-in-outline" onPress={() => setLoadStatus('auth')} />}
        </>}
    </View>;
  }

  return <GameContext.Provider value={{ ...state, playSpin, refillCoins, refresh, register, login, logout,
    player: { ...newPlayer(), ...state.player }, rules: remote?.rules ?? defaultRules, weights:remote?.weights,
    day:remote?.day ?? today, eventTotal:remote?.eventTotal ?? state.totalDonated, friends:remote?.friends ?? [],friendCode:remote?.friendCode,action,
    backendEnabled: Boolean(gameApi), projects: remote?.projects ?? DONATION_PROJECTS,
    profile: remote?.profile ?? null, rankings: remote?.rankings ?? null, history: remote?.history ?? null }}>
    <React.Fragment key={remote?.profile.id ?? 'offline'}>{children}</React.Fragment>
  </GameContext.Provider>;
};

export const useGame = (): GameContextType => {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame must be used within a GameProvider');
  return context;
};

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: COLORS.carbon, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 20 },
  title: { color: COLORS.white, fontWeight: '700', fontSize: 24 },
  message: { color: COLORS.ice, textAlign: 'center', lineHeight: 24 },
});
