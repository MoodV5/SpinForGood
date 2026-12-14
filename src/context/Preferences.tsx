import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAudioPlayer } from 'expo-audio';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { jstDay } from '../../server/src/arcade';
import { SoundManager } from '../services/soundManager';

const defaults = { dark: false, music: 0, effect: 100, vibrate: true, speed: 1, minutes: 0, remind: 0 };
type Options = typeof defaults;
const Context = createContext({ prefs: defaults, update: (_: Partial<Options>) => {} });
export const usePreferences = () => useContext(Context);
export function Preferences({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState(defaults);
  const [ready, setReady] = useState(false);
  const music = useAudioPlayer(require('../../assets/sounds/music.wav'));
  useEffect(() => {
    AsyncStorage.getItem('arcade.preferences')
      .then((data) => {
        if (data) setPrefs({ ...defaults, ...JSON.parse(data) });
      })
      .catch(console.warn)
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    SoundManager.volume(prefs.effect / 100);
    if (ready) void AsyncStorage.setItem('arcade.preferences', JSON.stringify(prefs)).catch(console.warn);
  }, [prefs, ready]);
  useEffect(() => {
    music.loop = true;
    music.volume = prefs.music / 100;
    if (prefs.music) music.play();
    else music.pause();
  }, [music, prefs.music]);
  return (
    <Context.Provider value={{ prefs, update: (values) => setPrefs((old) => ({ ...old, ...values })) }}>
      {children}
    </Context.Provider>
  );
}

// Count foreground time on the slot screen on this device, including across visits.
export function usePlayClock() {
  const { prefs } = usePreferences();
  const [seconds, setSeconds] = useState<number | null>(null);
  const [reminder, setReminder] = useState(false);
  useEffect(() => {
    let active = true,
      count = 0,
      day = jstDay(),
      ready = false;
    const save = () => {
      if (ready) void AsyncStorage.setItem('arcade.playtime', JSON.stringify({ day, count })).catch(console.warn);
    };
    AsyncStorage.getItem('arcade.playtime')
      .then((raw) => {
        const stored = JSON.parse(raw ?? 'null');
        if (stored?.day === day) count = stored.count;
      })
      .catch(console.warn)
      .finally(() => {
        ready = true;
        if (active) setSeconds(count);
      });
    const sub = AppState.addEventListener('change', save);
    const timer = setInterval(() => {
      if (!ready || AppState.currentState !== 'active') return;
      if (day !== jstDay()) {
        day = jstDay();
        count = 0;
        setReminder(false);
      }
      if (prefs.minutes && count >= prefs.minutes * 60) {
        setSeconds(count);
        return;
      }
      setSeconds(++count);
      if (count % 10 === 0) save();
      if (prefs.remind && count % (prefs.remind * 60) === 0) setReminder(true);
    }, 1000);
    return () => {
      active = false;
      clearInterval(timer);
      sub.remove();
      save();
    };
  }, [prefs.minutes, prefs.remind]);
  return {
    limited: Boolean(prefs.minutes && (seconds === null || seconds >= prefs.minutes * 60)),
    reminder,
    resume: () => setReminder(false),
  };
}
