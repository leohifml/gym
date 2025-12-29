import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useUser, GenderType } from "@/providers/UserProvider";
import { User, ChevronRight, Scale, Info } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";

export default function CompleteProfileScreen() {
  const [gender, setGender] = useState<GenderType>("prefer_not_to_say");
  const [bodyweight, setBodyweight] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { updateProfile, profile } = useUser();

  const handleComplete = async () => {
    const weightNum = parseFloat(bodyweight);
    if (isNaN(weightNum) || weightNum <= 0) {
      Alert.alert("Error", "Please enter a valid body weight");
      return;
    }

    if (gender === "prefer_not_to_say") {
      Alert.alert("Gender Required", "Please select a gender for accurate rank calculations.");
      return;
    }

    setLoading(true);
    try {
      await updateProfile({
        gender,
        bodyweight: weightNum,
      });
      router.replace("/(tabs)");
    } catch {
      Alert.alert("Error", "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  const genders: { label: string; value: GenderType }[] = [
    { label: "Male", value: "male" },
    { label: "Female", value: "female" }, 
  ];

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <User size={48} color="#FF6B35" strokeWidth={2.5} />
            </View>
            <Text style={styles.title}>Complete Your Profile</Text>
            <Text style={styles.subtitle}>We need a few more details to set your rank goals</Text>
          </View>

          <View style={styles.form}>
            <View style={styles.section}>
              <Text style={styles.label}>Biological Gender</Text>
              <Text style={styles.helperText}>Used for strength-to-weight ratio calculations.</Text>
              <View style={styles.genderGrid}>
                {genders.map((g) => (
                  <TouchableOpacity
                    key={g.value}
                    style={[
                      styles.genderButton,
                      gender === g.value && styles.genderButtonActive,
                    ]}
                    onPress={() => setGender(g.value)}
                  >
                    <Text
                      style={[
                        styles.genderText,
                        gender === g.value && styles.genderTextActive,
                      ]}
                    >
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.label}>Body Weight ({profile?.weight_unit || 'kg'})</Text>
              <View style={styles.inputWrapper}>
                <Scale size={20} color="#666" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="0.0"
                  placeholderTextColor="#666"
                  value={bodyweight}
                  onChangeText={setBodyweight}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>

            <View style={styles.infoCard}>
              <Info size={18} color="#FF6B35" />
              <Text style={styles.infoText}>
                Your data is kept private and used solely for calculating strength milestones and XP multipliers.
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={handleComplete}
              disabled={loading}
            >
              <LinearGradient
                colors={["#FF6B35", "#FF8C42"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradient}
              >
                <Text style={styles.buttonText}>
                  {loading ? "Saving..." : "Start My Journey"}
                </Text>
                <ChevronRight size={20} color="#FFF" />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0A0A0A",
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingTop: 40,
  },
  header: {
    alignItems: "center",
    marginBottom: 40,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#1A1A1A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
    borderWidth: 2,
    borderColor: "#FF6B35",
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 8,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "#888",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  form: {
    width: "100%",
  },
  section: {
    marginBottom: 28,
  },
  label: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  helperText: {
    fontSize: 13,
    color: "#666",
    marginBottom: 12,
  },
  genderGrid: {
    flexDirection: "row",
    gap: 10,
  },
  genderButton: {
    flex: 1,
    backgroundColor: "#1A1A1A",
    borderWidth: 1,
    borderColor: "#2A2A2A",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  genderButtonActive: {
    borderColor: "#FF6B35",
    backgroundColor: "#FF6B3510",
  },
  genderText: {
    color: "#888",
    fontSize: 14,
    fontWeight: "600",
  },
  genderTextActive: {
    color: "#FF6B35",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1A1A1A",
    borderWidth: 1,
    borderColor: "#2A2A2A",
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 18,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  infoCard: {
    flexDirection: "row",
    backgroundColor: "#1A1A1A",
    borderRadius: 12,
    padding: 16,
    gap: 12,
    marginBottom: 32,
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: "#999",
    lineHeight: 18,
  },
  button: {
    borderRadius: 14,
    overflow: "hidden",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  gradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 8,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
});
