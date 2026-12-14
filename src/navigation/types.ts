import type { NavigatorScreenParams } from '@react-navigation/native';
import type { DonationProject } from '../services/mockData';

export type MainTabParamList = { Club: undefined; ProjectSelect: undefined; Report: undefined; Map: undefined };
export type RootStackParamList = {
  Main: NavigatorScreenParams<MainTabParamList> | undefined;
  SlotGame: { project: DonationProject };
  Account: undefined;
};
