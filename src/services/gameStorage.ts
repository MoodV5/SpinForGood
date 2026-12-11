import { createInitialState, deserializeGame, GameState, serializeGame } from './gameState';

export const GAME_STORAGE_KEY = '@spinforgood/game/v1';

interface Storage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
}

/** Storage is injectable to verify reloads and failures without native APIs. */
export function createGameStorage(storage: Storage) {
  return {
    async load(): Promise<GameState> {
      const raw = await storage.getItem(GAME_STORAGE_KEY);
      return raw === null ? createInitialState() : deserializeGame(raw);
    },
    async save(state: GameState): Promise<void> {
      await storage.setItem(GAME_STORAGE_KEY, serializeGame(state));
    },
  };
}
