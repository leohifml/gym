import {
  StyleSheet,
  Text,
  View,
  Dimensions,
  Animated,
  PanResponder,
  TouchableOpacity,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useRef } from "react";
import { MapPin, Clock, Dumbbell, X, Heart } from "lucide-react-native";
import { MOCK_PROFILES, TrainingProfile } from "@/mocks/trainingProfiles";

const { width, height } = Dimensions.get("window");
const SWIPE_THRESHOLD = 120;

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [matches, setMatches] = useState<string[]>([]);
  
  const position = useRef(new Animated.ValueXY()).current;
  const rotate = position.x.interpolate({
    inputRange: [-width / 2, 0, width / 2],
    outputRange: ["-10deg", "0deg", "10deg"],
    extrapolate: "clamp",
  });

  const likeOpacity = position.x.interpolate({
    inputRange: [0, width / 4],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });

  const nopeOpacity = position.x.interpolate({
    inputRange: [-width / 4, 0],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        position.setValue({ x: gesture.dx, y: gesture.dy });
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > SWIPE_THRESHOLD) {
          swipeRight();
        } else if (gesture.dx < -SWIPE_THRESHOLD) {
          swipeLeft();
        } else {
          resetPosition();
        }
      },
    })
  ).current;

  const swipeRight = () => {
    Animated.timing(position, {
      toValue: { x: width + 100, y: 0 },
      duration: 250,
      useNativeDriver: false,
    }).start(() => {
      const profile = MOCK_PROFILES[currentIndex];
      if (profile) {
        setMatches([...matches, profile.id]);
      }
      nextCard();
    });
  };

  const swipeLeft = () => {
    Animated.timing(position, {
      toValue: { x: -width - 100, y: 0 },
      duration: 250,
      useNativeDriver: false,
    }).start(() => {
      nextCard();
    });
  };

  const resetPosition = () => {
    Animated.spring(position, {
      toValue: { x: 0, y: 0 },
      useNativeDriver: false,
    }).start();
  };

  const nextCard = () => {
    setCurrentIndex((prev) => prev + 1);
    position.setValue({ x: 0, y: 0 });
  };

  const handleLike = () => {
    swipeRight();
  };

  const handlePass = () => {
    swipeLeft();
  };

  const renderCard = (profile: TrainingProfile, index: number) => {
    if (index < currentIndex) return null;
    if (index > currentIndex + 1) return null;

    const isTopCard = index === currentIndex;
    const cardStyle = isTopCard
      ? {
          transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }],
        }
      : {
          transform: [{ scale: 0.95 }],
        };

    return (
      <Animated.View
        key={profile.id}
        style={[styles.card, cardStyle, { zIndex: MOCK_PROFILES.length - index }]}
        {...(isTopCard ? panResponder.panHandlers : {})}
      >
        <LinearGradient
          colors={["#2A2A2A", "#1A1A1A"]}
          style={StyleSheet.absoluteFill}
        />

        {isTopCard && (
          <>
            <Animated.View style={[styles.likeStamp, { opacity: likeOpacity }]}>
              <Text style={styles.stampText}>MATCH</Text>
            </Animated.View>
            <Animated.View style={[styles.nopeStamp, { opacity: nopeOpacity }]}>
              <Text style={styles.stampText}>PASS</Text>
            </Animated.View>
          </>
        )}

        <View style={styles.cardContent}>
          <View style={styles.avatarSection}>
            <View style={styles.largeAvatar}>
              <Text style={styles.largeAvatarEmoji}>{profile.avatar}</Text>
            </View>
            <View style={styles.nameSection}>
              <Text style={styles.cardName}>{profile.name}</Text>
              <Text style={styles.cardAge}>{profile.age} years old</Text>
            </View>
          </View>

          <View style={styles.strengthBadge}>
            <LinearGradient
              colors={["#FF6B35", "#E85A2C"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.strengthBadgeGradient}
            >
              <Text style={styles.strengthText}>{profile.strengthLevel}</Text>
            </LinearGradient>
          </View>

          <Text style={styles.bio}>{profile.bio}</Text>

          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <Dumbbell color="#FF6B35" size={18} />
              <Text style={styles.infoText}>{profile.trainingStyle}</Text>
            </View>
            <View style={styles.infoRow}>
              <MapPin color="#4A90E2" size={18} />
              <Text style={styles.infoText}>{profile.gymLocation}</Text>
            </View>
            <View style={styles.infoRow}>
              <Clock color="#9B59B6" size={18} />
              <Text style={styles.infoText}>{profile.availability.join(", ")}</Text>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  };

  const currentProfile = MOCK_PROFILES[currentIndex];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient colors={["#1A1A1A", "#0F0F0F"]} style={StyleSheet.absoluteFill} />

      <View style={styles.header}>
        <Text style={styles.title}>Discover Partners</Text>
        <View style={styles.matchCounter}>
          <Heart color="#FF6B35" size={20} fill="#FF6B35" />
          <Text style={styles.matchCount}>{matches.length}</Text>
        </View>
      </View>

      <View style={styles.cardContainer}>
        {currentIndex >= MOCK_PROFILES.length ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🎯</Text>
            <Text style={styles.emptyTitle}>That&apos;s everyone!</Text>
            <Text style={styles.emptyText}>
              Check back later for new training partners
            </Text>
            <TouchableOpacity
              style={styles.resetButton}
              onPress={() => {
                setCurrentIndex(0);
                setMatches([]);
              }}
            >
              <Text style={styles.resetButtonText}>Start Over</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {MOCK_PROFILES.map((profile, index) => renderCard(profile, index))}
          </>
        )}
      </View>

      {currentProfile && (
        <View style={styles.actions}>
          <TouchableOpacity style={styles.passButton} onPress={handlePass}>
            <X color="#FFF" size={32} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.likeButton} onPress={handleLike}>
            <Heart color="#FFF" size={32} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F0F0F",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "700" as const,
    color: "#FFF",
  },
  matchCounter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#2A2A2A",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  matchCount: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFF",
  },
  cardContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  card: {
    position: "absolute",
    width: width - 40,
    height: height * 0.65,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  cardContent: {
    flex: 1,
    padding: 24,
    justifyContent: "space-between",
  },
  avatarSection: {
    alignItems: "center",
    gap: 12,
  },
  largeAvatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#3A3A3A",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "#FF6B35",
  },
  largeAvatarEmoji: {
    fontSize: 64,
  },
  nameSection: {
    alignItems: "center",
  },
  cardName: {
    fontSize: 26,
    fontWeight: "700" as const,
    color: "#FFF",
  },
  cardAge: {
    fontSize: 14,
    color: "#999",
    marginTop: 4,
  },
  strengthBadge: {
    alignSelf: "center",
  },
  strengthBadgeGradient: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 16,
  },
  strengthText: {
    fontSize: 14,
    fontWeight: "700" as const,
    color: "#FFF",
    textTransform: "uppercase",
  },
  bio: {
    fontSize: 15,
    color: "#CCC",
    textAlign: "center",
    lineHeight: 22,
  },
  infoSection: {
    gap: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#222",
    padding: 12,
    borderRadius: 12,
  },
  infoText: {
    fontSize: 14,
    color: "#FFF",
    flex: 1,
  },
  likeStamp: {
    position: "absolute",
    top: 60,
    right: 40,
    borderWidth: 4,
    borderColor: "#00D47E",
    borderRadius: 8,
    padding: 12,
    transform: [{ rotate: "20deg" }],
    zIndex: 100,
  },
  nopeStamp: {
    position: "absolute",
    top: 60,
    left: 40,
    borderWidth: 4,
    borderColor: "#FF4458",
    borderRadius: 8,
    padding: 12,
    transform: [{ rotate: "-20deg" }],
    zIndex: 100,
  },
  stampText: {
    fontSize: 32,
    fontWeight: "700" as const,
    color: "#FFF",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 40,
    paddingVertical: 32,
  },
  passButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FF4458",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  likeButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#00D47E",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  emptyState: {
    alignItems: "center",
    padding: 40,
  },
  emptyEmoji: {
    fontSize: 80,
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "700" as const,
    color: "#FFF",
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: "#999",
    textAlign: "center",
    marginBottom: 32,
  },
  resetButton: {
    backgroundColor: "#FF6B35",
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 24,
  },
  resetButtonText: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFF",
  },
});
