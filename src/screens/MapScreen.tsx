// MapScreen: Donation projects and regional information

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DONATION_PROJECTS, DonationProject } from '../services/mockData';
import { useGame } from '../context/GameContext';
import { COLORS, GRADIENTS, SPACING, FONT_SIZES, BORDER_RADIUS, SHADOWS } from '../constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const REGIONS = ['すべて', 'アフリカ', 'アジア'] as const;

export const MapScreen: React.FC = () => {
  const game = useGame();
  const [selectedRegion, setSelectedRegion] = useState<string>('すべて');
  const [expandedProject, setExpandedProject] = useState<string | null>(null);

  const filteredProjects = selectedRegion === 'すべて'
    ? DONATION_PROJECTS
    : DONATION_PROJECTS.filter(p => p.region === selectedRegion);

  // Calculate total across all projects
  const totalGoal = DONATION_PROJECTS.reduce((sum, p) => sum + p.goal, 0);
  const totalCurrent = DONATION_PROJECTS.reduce((sum, p) => sum + p.current, 0);
  const totalProgress = Math.round((totalCurrent / totalGoal) * 100);

  return (
    <LinearGradient colors={[...GRADIENTS.background]} style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>🌍 募金プロジェクト</Text>
            <Text style={styles.subtitle}>世界各地の支援先を見てみよう</Text>
          </View>

          {/* Global Summary */}
          <View style={styles.summaryCard}>
            <LinearGradient
              colors={['#1A3A2A', '#16142A']}
              style={styles.summaryGradient}
            >
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryTitle}>🌐 世界の募金状況</Text>
                <Text style={styles.summaryPercent}>{totalProgress}%</Text>
              </View>

              {/* Progress bar */}
              <View style={styles.progressBarBg}>
                <LinearGradient
                  colors={[COLORS.success, COLORS.successDark]}
                  style={[styles.progressBarFill, { width: `${totalProgress}%` as any }]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                />
              </View>

              <View style={styles.summaryStats}>
                <View style={styles.summaryStatItem}>
                  <Text style={styles.summaryStatValue}>
                    {totalCurrent.toLocaleString()}
                  </Text>
                  <Text style={styles.summaryStatLabel}>現在の達成額</Text>
                </View>
                <View style={styles.summaryStatItem}>
                  <Text style={styles.summaryStatValue}>
                    {totalGoal.toLocaleString()}
                  </Text>
                  <Text style={styles.summaryStatLabel}>目標額</Text>
                </View>
                <View style={styles.summaryStatItem}>
                  <Text style={[styles.summaryStatValue, { color: COLORS.gold }]}>
                    {game.totalDonated.toLocaleString()}
                  </Text>
                  <Text style={styles.summaryStatLabel}>あなたの貢献</Text>
                </View>
              </View>
            </LinearGradient>
          </View>

          {/* Region Filter */}
          <View style={styles.regionFilter}>
            {REGIONS.map(region => (
              <TouchableOpacity
                key={region}
                style={[
                  styles.regionButton,
                  selectedRegion === region && styles.regionButtonActive,
                ]}
                onPress={() => setSelectedRegion(region)}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.regionText,
                  selectedRegion === region && styles.regionTextActive,
                ]}>
                  {region === 'アフリカ' ? '🌍 ' : region === 'アジア' ? '🌏 ' : ''}
                  {region}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Project Cards */}
          <View style={styles.projectList}>
            {filteredProjects.map(project => {
              const progress = Math.round((project.current / project.goal) * 100);
              const isExpanded = expandedProject === project.id;

              return (
                <TouchableOpacity
                  key={project.id}
                  style={styles.projectCard}
                  onPress={() => setExpandedProject(isExpanded ? null : project.id)}
                  activeOpacity={0.85}
                >
                  {/* Card header */}
                  <View style={styles.projectHeader}>
                    <View style={styles.projectEmoji}>
                      <Text style={styles.projectEmojiText}>{project.emoji}</Text>
                    </View>
                    <View style={styles.projectTitleArea}>
                      <View style={styles.projectNameRow}>
                        <Text style={styles.projectFlag}>{project.flag}</Text>
                        <Text style={styles.projectCountry}>{project.country}</Text>
                      </View>
                      <Text style={styles.projectName}>{project.name}</Text>
                    </View>
                    <View style={styles.projectPercentBadge}>
                      <Text style={styles.projectPercentText}>{progress}%</Text>
                    </View>
                  </View>

                  {/* Progress bar */}
                  <View style={styles.projectProgressBg}>
                    <View
                      style={[
                        styles.projectProgressFill,
                        {
                          width: `${progress}%` as any,
                          backgroundColor: progress >= 75
                            ? COLORS.success
                            : progress >= 50
                            ? COLORS.warning
                            : COLORS.casinoRedLight,
                        },
                      ]}
                    />
                  </View>

                  {/* Amount info */}
                  <View style={styles.projectAmounts}>
                    <Text style={styles.projectCurrent}>
                      {project.current.toLocaleString()} コイン
                    </Text>
                    <Text style={styles.projectGoal}>
                      / {project.goal.toLocaleString()} コイン
                    </Text>
                  </View>

                  {/* Expanded description */}
                  {isExpanded && (
                    <View style={styles.projectDescription}>
                      <Text style={styles.projectDescText}>
                        {project.description}
                      </Text>
                      <View style={styles.projectRegionBadge}>
                        <Text style={styles.projectRegionText}>
                          {project.region}
                        </Text>
                      </View>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Info Note */}
          <View style={styles.infoNote}>
            <Text style={styles.infoNoteText}>
              💡 スロットで獲得したコインの10%が自動的に{'\n'}
              これらのプロジェクトに寄付されます
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1 },
  scrollContent: { paddingBottom: 32 },

  // Header
  header: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 12,
  },
  title: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: '900',
    color: COLORS.gold,
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginTop: 4,
  },

  // Summary
  summaryCard: {
    marginHorizontal: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: COLORS.success,
    ...SHADOWS.dark,
  },
  summaryGradient: {
    padding: SPACING.md,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '800',
    color: COLORS.white,
  },
  summaryPercent: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '900',
    color: COLORS.success,
  },
  progressBarBg: {
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.surfaceHighlight,
    overflow: 'hidden',
    marginBottom: 16,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  summaryStatItem: {
    alignItems: 'center',
    flex: 1,
  },
  summaryStatValue: {
    fontSize: FONT_SIZES.md,
    fontWeight: '800',
    color: COLORS.success,
  },
  summaryStatLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  // Region Filter
  regionFilter: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginVertical: 16,
    paddingHorizontal: SPACING.md,
  },
  regionButton: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: BORDER_RADIUS.round,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
  },
  regionButtonActive: {
    backgroundColor: COLORS.surfaceLight,
    borderColor: COLORS.gold,
    ...SHADOWS.goldSubtle,
  },
  regionText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  regionTextActive: {
    color: COLORS.gold,
  },

  // Project Cards
  projectList: {
    paddingHorizontal: SPACING.md,
    gap: 12,
  },
  projectCard: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.cardBorder,
    ...SHADOWS.dark,
  },
  projectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  projectEmoji: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.surfaceHighlight,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  projectEmojiText: {
    fontSize: 24,
  },
  projectTitleArea: {
    flex: 1,
  },
  projectNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  projectFlag: {
    fontSize: 16,
  },
  projectCountry: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  projectName: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  projectPercentBadge: {
    backgroundColor: COLORS.surfaceHighlight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.round,
  },
  projectPercentText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '800',
    color: COLORS.gold,
  },
  projectProgressBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceHighlight,
    overflow: 'hidden',
    marginBottom: 8,
  },
  projectProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  projectAmounts: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  projectCurrent: {
    fontSize: FONT_SIZES.md,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  projectGoal: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
    marginLeft: 4,
  },
  projectDescription: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
  },
  projectDescText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  projectRegionBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surfaceHighlight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: BORDER_RADIUS.round,
    marginTop: 10,
  },
  projectRegionText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textMuted,
    fontWeight: '700',
  },

  // Info Note
  infoNote: {
    marginTop: 24,
    marginHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.goldDark,
    borderLeftWidth: 4,
  },
  infoNoteText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
    textAlign: 'center',
  },
});
