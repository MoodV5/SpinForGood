import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Preferences } from './src/context/Preferences';
import { GameProvider } from './src/context/GameContext';
import { AppNavigator } from './src/navigation/TabNavigator';
import { SoundManager } from './src/services/soundManager';
import { COLORS } from './src/constants/theme';

const navigationTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, notification: COLORS.red, primary: COLORS.indigo, background: COLORS.canvas, card: COLORS.carbon, text: COLORS.carbon, border: COLORS.carbon },
};

export default function App() {
  useEffect(() => {
    void SoundManager.init().catch(() => { /* SoundManager logs the error and retries on the next play. */ });
    return () => SoundManager.dispose();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Preferences><GameProvider>
        <NavigationContainer theme={navigationTheme}>
          <AppNavigator />
        </NavigationContainer>
      </GameProvider></Preferences>
    </SafeAreaProvider>
  );
}
