// SoundManager: Handles loading and playing sound effects for the game
import { Audio } from 'expo-av';

export const SOUNDS = {
  tap: require('../../assets/sounds/tap.wav'),
  lever: require('../../assets/sounds/lever.wav'),
  spin: require('../../assets/sounds/spin.wav'),
  stop: require('../../assets/sounds/stop.wav'),
  win: require('../../assets/sounds/win.wav'),
  lose: require('../../assets/sounds/lose.wav'),
};

const soundObjects: Record<string, Audio.Sound> = {};

export const SoundManager = {
  async init() {
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      });

      // Quick load for common sounds to reduce initial latency
      const loadPromises = Object.entries(SOUNDS).map(async ([key, asset]) => {
        const { sound } = await Audio.Sound.createAsync(asset);
        soundObjects[key] = sound;
        
        // Setup loop for the spin sound
        if (key === 'spin') {
          await sound.setIsLoopingAsync(true);
        }
      });

      await Promise.all(loadPromises);
      console.log('Sounds loaded successfully');
    } catch (error) {
      console.warn('Failed to load sounds:', error);
    }
  },

  async play(name: keyof typeof SOUNDS) {
    try {
      const sound = soundObjects[name];
      if (sound) {
        // Stop and replay to allow rapid consecutive plays
        await sound.stopAsync();
        await sound.playAsync();
      }
    } catch (e) {
      // ignore
    }
  },

  async stop(name: keyof typeof SOUNDS) {
    try {
      const sound = soundObjects[name];
      if (sound) {
        await sound.stopAsync();
      }
    } catch (e) {
      // ignore
    }
  }
};
