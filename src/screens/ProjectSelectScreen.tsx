// ProjectSelectScreen: Full-screen project selection before playing the slot

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { DONATION_PROJECTS, DonationProject } from '../services/mockData';
import { useGame } from '../context/GameContext';
import { COLORS, GRADIENTS, SPACING, FONT_SIZES, BORDER_RADIUS, SHADOWS } from '../constants/theme';

import { SoundManager } from '../services/soundManager';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = SCREEN_WIDTH - 40;

export const ProjectSelectScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const game = useGame();
  const [selectedId, setSelectedId] = useState<string>(DONATION_PROJECTS[0].id);

  const selectedProject = DONATION_PROJECTS.find(p => p.id === selectedId)!;

  const handleConfirm = () => {
    SoundManager.play('tap');
    navigation.navigate('SlotGame', { project: selectedProject });
  };

  const renderStars = (count: number) =>
    Array.from({ length: 5 }, (_, i) => (
      <Text
        key={i}
        style={{ fontSize: 16, color: i < count ? COLORS.gold : COLORS.surfaceHighlight }}
      >
        ★
      </Text>
    ));

  return (
    <LinearGradient colors={[...GRADIENTS.background]} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerEmoji}>🌍</Text>
            <Text style={styles.title}>募金先を選ぼう</Text>
            <Text style={styles.subtitle}>
              寄付の割合が高いほど当たりやすくなります
            </Text>
          </View>

          {/* Coin display */}
          <View style={styles.coinBadge}>
            <Text style={styles.coinText}>💰 {game.coins.toLocaleString()} コイン</Text>
          </View>

          {/* Project Cards */}
          <View style={styles.cardList}>
            {DONATION_PROJECTS.map(project => {
              const isSelected = selectedId === project.id;
              const donationPct = Math.round((1 - project.selfReturnRate) * 100);
              const selfPct = Math.round(project.selfReturnRate * 100);
              const progress = Math.round((project.current / project.goal) * 100);
              const donated = game.donationsByProject[project.id] || 0;

              return (
                <TouchableOpacity
                  key={project.id}
                  style={[styles.card, isSelected && styles.cardSelected]}
                  onPress={() => {
                    SoundManager.play('tap');
                    setSelectedId(project.id);
                  }}
                  activeOpacity={0.8}
                >
                  {/* Selected indicator */}
                  {isSelected && (
                    <View style={styles.selectedRibbon}>
                      <Text style={styles.selectedRibbonText}>選択中</Text>
                    </View>
                  )}

                  {/* Top row: flag, name, emoji */}
                  <View style={styles.cardTop}>
                    <View style={styles.cardTitleArea}>
                      <Text style={styles.cardFlag}>{project.flag}</Text>
                      <View>
                        <Text style={[styles.cardCountry, isSelected && styles.cardCountrySelected]}>
                          {project.country}
                        </Text>
                        <Text style={styles.cardName}>{project.emoji} {project.name}</Text>
                      </View>
                    </View>
                  </View>

                  {/* Description */}
                  <Text style={styles.cardDesc}>{project.description}</Text>

                  {/* Progress bar */}
                  <View style={styles.progressSection}>
                    <View style={styles.progressBarBg}>
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            width: `${progress}%` as any,
                            backgroundColor: progress >= 60 ? COLORS.success : COLORS.warning,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.progressText}>
                      {project.current.toLocaleString()} / {project.goal.toLocaleString()} ({progress}%)
                    </Text>
                  </View>

                  {/* Rates & Luck */}
                  <View style={styles.cardRates}>
                    <View style={styles.rateBox}>
                      <Text style={styles.rateBoxLabel}>あなたへの還元</Text>
                      <Text style={[styles.rateBoxValue, { color: COLORS.gold }]}>
                        {selfPct}%
                      </Text>
                    </View>
                    <View style={styles.rateDivider} />
                    <View style={styles.rateBox}>
                      <Text style={styles.rateBoxLabel}>プロジェクトへ寄付</Text>
                      <Text style={[styles.rateBoxValue, { color: COLORS.success }]}>
                        {donationPct}%
                      </Text>
                    </View>
                    <View style={styles.rateDivider} />
                    <View style={styles.rateBox}>
                      <Text style={styles.rateBoxLabel}>当たり運</Text>
                      <View style={styles.starsRow}>{renderStars(project.luckStars)}</View>
                    </View>
                  </View>

                  {/* Your donations to this project */}
                  {donated > 0 && (
                    <View style={styles.donatedBadge}>
                      <Text style={styles.donatedText}>
                        💚 あなたの寄付: {donated.toLocaleString()} コイン
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* Fixed bottom confirm button */}
        <View style={styles.bottomBar}>
          <View style={styles.selectedInfo}>
            <Text style={styles.selectedInfoLabel}>選択中:</Text>
            <Text style={styles.selectedInfoName}>
              {selectedProject.flag} {selectedProject.name}
            </Text>
          </View>
          <TouchableOpacity onPress={handleConfirm} activeOpacity={0.85}>
            <LinearGradient
              colors={[...GRADIENTS.casinoRed]}
              style={styles.confirmButton}
            >
              <Text style={styles.confirmText}>🎰 スロットへ</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: {
    paddingBottom: 120,
  },

  // Header
  header: {
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerEmoji: {
    fontSize: 48,
    marginBottom: 8,
  },
  title: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '900',
    color: COLORS.gold,
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 6,
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 20,
  },

  // Coin
  coinBadge: {
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.round,
    borderWidth: 1,
    borderColor: COLORS.goldDark,
    marginVertical: 12,
  },
  coinText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.gold,
  },

  // Cards
  cardList: {
    paddingHorizontal: 20,
    gap: 14,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1.5,
    borderColor: COLORS.cardBorder,
    position: 'relative',
    overflow: 'hidden',
  },
  cardSelected: {
    borderColor: COLORS.gold,
    backgroundColor: COLORS.surfaceLight,
    ...SHADOWS.goldSubtle,
  },
  selectedRibbon: {
    position: 'absolute',
    top: 10,
    right: -28,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 30,
    paddingVertical: 3,
    transform: [{ rotate: '45deg' }],
    zIndex: 10,
  },
  selectedRibbonText: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.background,
  },

  // Card content
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitleArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardFlag: {
    fontSize: 36,
  },
  cardCountry: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  cardCountrySelected: {
    color: COLORS.gold,
  },
  cardName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  cardDesc: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 10,
  },

  // Progress
  progressSection: {
    marginBottom: 12,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceHighlight,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
  },

  // Rates
  cardRates: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: BORDER_RADIUS.md,
    padding: 10,
    alignItems: 'center',
  },
  rateBox: {
    flex: 1,
    alignItems: 'center',
  },
  rateBoxLabel: {
    fontSize: 9,
    color: COLORS.textMuted,
    fontWeight: '600',
    marginBottom: 4,
  },
  rateBoxValue: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '900',
  },
  rateDivider: {
    width: 1,
    height: 32,
    backgroundColor: COLORS.divider,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 1,
  },

  // User donation badge
  donatedBadge: {
    marginTop: 10,
    backgroundColor: '#0A2A1A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BORDER_RADIUS.round,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: COLORS.successDark,
  },
  donatedText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.success,
    fontWeight: '700',
  },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectedInfo: {
    flex: 1,
    marginRight: 12,
  },
  selectedInfoLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
  },
  selectedInfoName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.gold,
    marginTop: 2,
  },
  confirmButton: {
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: BORDER_RADIUS.round,
    shadowColor: COLORS.casinoRed,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 10,
  },
  confirmText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '900',
    color: COLORS.white,
    letterSpacing: 2,
  },
});
