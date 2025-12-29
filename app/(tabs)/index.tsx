import { useState, useMemo } from "react";
import { StyleSheet, Text, View, ScrollView, Dimensions, TouchableOpacity, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useUser } from "@/providers/UserProvider";
import { useActivity } from "@/providers/ActivityProvider";
import { getRankFromXP, getProgressInRank } from "@/constants/ranks";
import { Flame, Trophy, Target, Users, AlertCircle, X } from "lucide-react-native";

const { width } = Dimensions.get("window");

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { 
    profile, 
    isLoading: userLoading, 
    isProfileComplete, 
    isProfileAlertDismissed, 
    dismissProfileAlert 
  } = useUser();
  const { heatmapData, getCurrentStreak, isLoading: activityLoading } = useActivity();

  if (userLoading || activityLoading || !profile) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.loadingText}>Forging your dashboard...</Text>
      </View>
    );
  }

  const rank = getRankFromXP(profile.total_xp);
  const progress = getProgressInRank(profile.total_xp);
  const streak = getCurrentStreak();

  const renderHeatmap = () => {
    const weeks = 52;
    const daysInWeek = 7;
    const cellSize = (width - 80) / weeks;
    const today = new Date();
    
    const heatmapCells = [];
    
    for (let week = 0; week < weeks; week++) {
      for (let day = 0; day < daysInWeek; day++) {
        const daysAgo = (weeks - week - 1) * 7 + (daysInWeek - day - 1);
        const date = new Date(today);
        date.setDate(date.getDate() - daysAgo);
        const dateKey = date.toISOString().split("T")[0];
        const activity = heatmapData.get(dateKey);
        
        let color = "#1A1A1A";
        if (activity) {
          if (activity.intensity === 1) color = "#FF6B3544";
          if (activity.intensity === 2) color = "#FF6B3588";
          if (activity.intensity === 3) color = "#FF6B35";
        }
        
        heatmapCells.push(
          <View
            key={`${week}-${day}`}
            style={[
              styles.heatmapCell,
              {
                backgroundColor: color,
                width: cellSize - 2,
                height: cellSize - 2,
                top: day * cellSize,
                left: week * cellSize,
              },
            ]}
          />
        );
      }
    }
    
    return (
      <View style={[styles.heatmapContainer, { height: daysInWeek * cellSize }]}>
        {heatmapCells}
      </View>
    );
  };

  const renderProfileAlert = () => {
    if (isProfileComplete || isProfileAlertDismissed) return null;

    return (
      <View style={styles.alertCard}>
        <LinearGradient
          colors={["#FF6B35", "#FF8C35"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.alertGradient}
        />
        <View style={styles.alertContent}>
          <View style={styles.alertIconContainer}>
            <AlertCircle color="#FF6B35" size={24} />
          </View>
          <View style={styles.alertTextContainer}>
            <Text style={styles.alertTitle}>Complete Your Profile</Text>
            <Text style={styles.alertSubtitle}>
              Add your bodyweight and gender for full functionality.
            </Text>
          </View>
          <View style={styles.alertActions}>
            <TouchableOpacity
              style={styles.alertButton}
              onPress={() => router.push("/complete-profile")}
            >
              <Text style={styles.alertButtonText}>Finish</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.alertDismiss}
              onPress={dismissProfileAlert}
            >
              <X color="#666" size={20} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={["#1A1A1A", "#0F0F0F"]}
        style={StyleSheet.absoluteFill}
      />
      
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.profileSection}>
            <View style={styles.avatarContainer}>
              <Text style={styles.avatar}>{profile.avatar_url || "👤"}</Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.username}>{profile.username}</Text>
              <LinearGradient
                colors={rank.gradient as [string, string, ...string[]]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.rankBadge}
              >
                <Text style={styles.rankText}>{rank.name}</Text>
              </LinearGradient>
            </View>
          </View>
          
          <View style={styles.xpSection}>
            <Text style={styles.xpLabel}>XP</Text>
            <Text style={styles.xpValue}>{profile.total_xp.toLocaleString()}</Text>
          </View>
        </View>

        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]}>
            <LinearGradient
              colors={rank.gradient as [string, string, ...string[]]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </View>
        </View>
        
        {renderProfileAlert()}

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Flame color="#FF6B35" size={24} />
            </View>
            <Text style={styles.statValue}>{streak}</Text>
            <Text style={styles.statLabel}>Day Streak</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Trophy color="#FFD700" size={24} />
            </View>
            <Text style={styles.statValue}>{rank.name}</Text>
            <Text style={styles.statLabel}>Current Rank</Text>
          </View>
          
          <View style={styles.statCard}>
            <View style={styles.statIcon}>
              <Target color="#4A90E2" size={24} />
            </View>
            <Text style={styles.statValue}>{Math.round(progress * 100)}%</Text>
            <Text style={styles.statLabel}>Next Rank</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>52-Week Activity</Text>
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#1A1A1A" }]} />
                <Text style={styles.legendText}>None</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#FF6B3544" }]} />
                <Text style={styles.legendText}>Nutrition</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#FF6B3588" }]} />
                <Text style={styles.legendText}>Workout</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: "#FF6B35" }]} />
                <Text style={styles.legendText}>Both</Text>
              </View>
            </View>
          </View>
          {renderHeatmap()}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Training Partners</Text>
          <View style={styles.partnersPlaceholder}>
            <Users color="#666" size={48} />
            <Text style={styles.placeholderText}>No active partners</Text>
            <Text style={styles.placeholderSubtext}>
              Visit Discover to find training partners
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F0F0F",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  profileSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#2A2A2A",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FF6B35",
  },
  avatar: {
    fontSize: 32,
  },
  profileInfo: {
    gap: 6,
  },
  username: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#FFF",
  },
  rankBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: "flex-start",
  },
  rankText: {
    fontSize: 12,
    fontWeight: "700" as const,
    color: "#FFF",
    textTransform: "uppercase",
  },
  xpSection: {
    alignItems: "flex-end",
  },
  xpLabel: {
    fontSize: 12,
    fontWeight: "600" as const,
    color: "#999",
    textTransform: "uppercase",
  },
  xpValue: {
    fontSize: 24,
    fontWeight: "700" as const,
    color: "#FF6B35",
  },
  progressBar: {
    height: 8,
    backgroundColor: "#2A2A2A",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 24,
  },
  progressFill: {
    height: "100%",
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 32,
  },
  statCard: {
    flex: 1,
    backgroundColor: "#1A1A1A",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  statIcon: {
    marginBottom: 8,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#FFF",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: "600" as const,
    color: "#999",
    textAlign: "center",
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700" as const,
    color: "#FFF",
    marginBottom: 12,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  legendText: {
    fontSize: 11,
    color: "#999",
  },
  heatmapContainer: {
    position: "relative",
    width: "100%",
    backgroundColor: "#0F0F0F",
    borderRadius: 12,
    padding: 8,
  },
  heatmapCell: {
    position: "absolute",
    borderRadius: 2,
    borderWidth: 1,
    borderColor: "#0F0F0F",
  },
  partnersPlaceholder: {
    backgroundColor: "#1A1A1A",
    borderRadius: 16,
    padding: 40,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  placeholderText: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#999",
    marginTop: 16,
  },
  placeholderSubtext: {
    fontSize: 13,
    color: "#666",
    marginTop: 8,
    textAlign: "center",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#999",
    fontSize: 16,
    fontWeight: "600" as const,
  },
  alertCard: {
    width: width - 40,
    backgroundColor: "#1A1A1A",
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  alertGradient: {
    height: 4,
  },
  alertContent: {
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  alertTextContainer: {
    flex: 1,
    gap: 2,
  },
  alertTitle: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700",
  },
  alertSubtitle: {
    color: "#999",
    fontSize: 13,
  },
  alertButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#2A2A2A",
    borderRadius: 8,
  },
  alertButtonText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  alertIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FF6B351A",
    alignItems: "center",
    justifyContent: "center",
  },
  alertActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  alertDismiss: {
    padding: 4,
  },
});
