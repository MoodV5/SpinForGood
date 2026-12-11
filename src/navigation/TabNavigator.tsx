import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProjectSelectScreen } from '../screens/ProjectSelectScreen';
import { SlotScreen } from '../screens/SlotScreen';
import { ReportScreen } from '../screens/ReportScreen';
import { MapScreen } from '../screens/MapScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { COLORS, FONTS } from '../constants/theme';
import type { MainTabParamList, RootStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

const TabNavigator: React.FC = () => {
  const insets = useSafeAreaInsets();
  return <Tab.Navigator screenOptions={{
    headerShown: false,
    sceneStyle: { backgroundColor: COLORS.background },
    tabBarStyle: [styles.tabBar, { height: 72 + insets.bottom, paddingBottom: Math.max(insets.bottom, 8) }],
    tabBarItemStyle: { paddingVertical: 4 },
    tabBarActiveTintColor: COLORS.mint,
    tabBarInactiveTintColor: COLORS.textMuted,
    tabBarLabelStyle: styles.tabBarLabel,
  }}>
    <Tab.Screen name="ProjectSelect" component={ProjectSelectScreen} options={{
      tabBarLabel: 'プレイ',
      tabBarIcon: ({ focused, color }) => <TabIcon name={focused ? 'game-controller' : 'game-controller-outline'} color={color} focused={focused} />,
    }} />
    <Tab.Screen name="Report" component={ReportScreen} options={{
      tabBarLabel: 'レポート',
      tabBarIcon: ({ focused, color }) => <TabIcon name={focused ? 'stats-chart' : 'stats-chart-outline'} color={color} focused={focused} />,
    }} />
    <Tab.Screen name="Map" component={MapScreen} options={{
      tabBarLabel: 'プロジェクト',
      tabBarIcon: ({ focused, color }) => <TabIcon name={focused ? 'earth' : 'earth-outline'} color={color} focused={focused} />,
    }} />
  </Tab.Navigator>;
};

function TabIcon({ name, color, focused }: { name: React.ComponentProps<typeof Ionicons>['name']; color: string; focused: boolean }) {
  return <View style={[styles.icon, focused && styles.iconActive]}><Ionicons name={name} size={21} color={color} /></View>;
}

export const AppNavigator: React.FC = () => (
  <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: COLORS.background } }}>
    <Stack.Screen name="Main" component={TabNavigator} />
    <Stack.Screen name="Account" component={AccountScreen} />
    <Stack.Screen name="SlotGame" component={SlotScreen} options={{ animation: 'slide_from_right', gestureEnabled: false }} />
  </Stack.Navigator>
);

const styles = StyleSheet.create({
  tabBar: { backgroundColor: COLORS.tabBar, borderTopColor: COLORS.tabBarBorder, borderTopWidth: 1, paddingTop: 6 },
  tabBarLabel: { fontSize: 10, lineHeight: 14, fontWeight: '700', fontFamily: FONTS.ui },
  icon: { width: 48, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  iconActive: { backgroundColor: COLORS.surfaceLight },
});
