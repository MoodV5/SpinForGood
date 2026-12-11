import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { createGameApi } from './gameApi';

const apiBaseUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
// Separate credentials by API host. Native credentials stay in the iOS Keychain / Android Keystore.
const hashStorageKey = (key: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, key);
export const gameApi = apiBaseUrl ? createGameApi({
  baseUrl: apiBaseUrl,
  uuid: Crypto.randomUUID,
  store: {
    async getItem(key) {
      if (Platform.OS === 'web') return typeof window === 'undefined' ? null : window.sessionStorage.getItem(key);
      return SecureStore.getItemAsync(await hashStorageKey(key));
    },
    async setItem(key, value) {
      if (Platform.OS === 'web') { window.sessionStorage.setItem(key, value); return; }
      await SecureStore.setItemAsync(await hashStorageKey(key), value);
    },
  },
}) : null;
