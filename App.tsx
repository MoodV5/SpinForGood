import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { DarkTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GameProvider } from './src/context/GameContext';
import { AppNavigator } from './src/navigation/TabNavigator';
import { SoundManager } from './src/services/soundManager';
import { COLORS } from './src/constants/theme';

const navigationTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: COLORS.mint, background: COLORS.background, card: COLORS.surface, text: COLORS.textPrimary, border: COLORS.cardBorder },
};

export default function App() {
  useEffect(() => {
    void SoundManager.init().catch(() => { /* SoundManager logs the error and retries on the next play. */ });
    return () => SoundManager.dispose();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <GameProvider>
        <NavigationContainer theme={navigationTheme}>
          <AppNavigator />
        </NavigationContainer>
      </GameProvider>
    </SafeAreaProvider>
  );
}
