import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Animated,
  Alert,
  FlatList,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useState, useRef } from "react";
import { Dumbbell, Apple, Plus, X, Check, Zap, Layers, ChevronDown, Search } from "lucide-react-native";
import { useActivity, SetType, Exercise } from "@/providers/ActivityProvider";
import { useUser } from "@/providers/UserProvider";
import * as Haptics from "expo-haptics";

type TabType = "workout" | "nutrition";

interface ExerciseSet {
  reps: number;
  weight: number;
  type: SetType;
  unit: "kg" | "lbs";
}

const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
};

export default function LogScreen() {
  const insets = useSafeAreaInsets();
  const { 
    workoutLogs, 
    addWorkoutLog, 
    addNutritionLog, 
    getTodayActivity, 
    availableExercises,
    isLoading 
  } = useActivity();
  const { profile, updateProfile, addXP } = useUser();
  
  const [activeTab, setActiveTab] = useState<TabType>("workout");
  const [showExerciseModal, setShowExerciseModal] = useState<boolean>(false);
  const [showNutritionModal, setShowNutritionModal] = useState<boolean>(false);
  const [showXPModal, setShowXPModal] = useState<boolean>(false);
  const [earnedXP, setEarnedXP] = useState<number>(0);

  // Exercise Picker State
  const [showPicker, setShowPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [activeExerciseIndex, setActiveExerciseIndex] = useState<number | null>(null);

  const xpScale = useRef(new Animated.Value(0)).current;

  const [exercises, setExercises] = useState<Exercise[]>([
    {
      id: Date.now().toString(),
      name: "",
      sets: [{ reps: 0, weight: 0, type: "normal", unit: profile.weight_unit }],
    },
  ]);

  const resetExercise = () => {
    setExercises([
      {
        id: Date.now().toString(),
        name: "",
        sets: [{ reps: 0, weight: 0, type: "normal", unit: profile.weight_unit }],
      },
    ]);
  };

  // -- EXERCISE PICKER LOGIC --
  const filteredExercises = availableExercises.filter(ex => 
    ex.name.toLowerCase().includes(pickerSearch.toLowerCase())
  );

  const handleSelectExercise = (exerciseData: any) => {
    if (activeExerciseIndex !== null) {
      const updated = [...exercises];
      // Update name AND id so we know it's a real DB exercise
      updated[activeExerciseIndex].name = exerciseData.name;
      updated[activeExerciseIndex].id = exerciseData.id || Date.now().toString(); 
      setExercises(updated);
    }
    closePicker();
  };

  const handleCreateExercise = () => {
    if (activeExerciseIndex !== null && pickerSearch.trim().length > 0) {
      const updated = [...exercises];
      updated[activeExerciseIndex].name = pickerSearch;
      // We leave ID as is (temp) - backend will create it
      setExercises(updated);
    }
    closePicker();
  };

  const closePicker = () => {
    setShowPicker(false);
    setPickerSearch("");
    setActiveExerciseIndex(null);
  };
  // ---------------------------

  const toggleWeightUnit = () => {
    const newUnit: "kg" | "lbs" = profile.weight_unit === "kg" ? "lbs" : "kg";
    updateProfile({ weight_unit: newUnit });

    const updatedExercises = exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((set) => ({
        ...set,
        unit: newUnit,
        weight:
          newUnit === "kg"
            ? Math.round((set.weight / 2.20462) * 10) / 10
            : Math.round(set.weight * 2.20462 * 10) / 10,
      })),
    }));
    setExercises(updatedExercises);
  };

  const addExercise = (isGroup: boolean = false) => {
    const lastExercise = exercises[exercises.length - 1];
    const newGroupId = isGroup ? generateUUID() : undefined;
    
    if (isGroup) {
      // Add two exercises as a group
      setExercises([
        ...exercises,
        {
          id: generateUUID(),
          name: "",
          sets: [{ reps: 0, weight: 0, type: "normal", unit: profile.weight_unit }],
          groupId: newGroupId,
          groupOrder: 1,
        },
        {
          id: generateUUID(),
          name: "",
          sets: [{ reps: 0, weight: 0, type: "normal", unit: profile.weight_unit }],
          groupId: newGroupId,
          groupOrder: 2,
        }
      ]);
    } else {
      setExercises([
        ...exercises,
        {
          id: generateUUID(),
          name: "",
          sets: [{ reps: 0, weight: 0, type: "normal", unit: profile.weight_unit }],
          groupId: lastExercise?.groupId,
          groupOrder: lastExercise?.groupId
            ? (lastExercise.groupOrder || 0) + 1
            : undefined,
        },
      ]);
    }
  };

  const removeExercise = (index: number) => {
    setExercises(exercises.filter((_, i) => i !== index));
  };

  // We kept this for direct text editing if needed, but UI now favors the picker
  const updateExerciseName = (index: number, name: string) => {
    const updated = [...exercises];
    updated[index].name = name;
    setExercises(updated);
  };

  const toggleExerciseGrouping = (index: number) => {
    const updated = [...exercises];
    const current = updated[index];
    
    if (current.groupId) {
      // Remove from group
      current.groupId = undefined;
      current.groupOrder = undefined;
    } else {
      // Add to nearest group or create new
      const prev = updated[index - 1];
      const next = updated[index + 1];
      
      if (prev?.groupId) {
        current.groupId = prev.groupId;
        current.groupOrder = (prev.groupOrder || 0) + 1;
      } else if (next?.groupId) {
        current.groupId = next.groupId;
        current.groupOrder = 1; // It becomes the first, but we should shift others
        // Shift next items
        for (let i = index + 1; i < updated.length; i++) {
          if (updated[i].groupId === next.groupId) {
            updated[i].groupOrder = (updated[i].groupOrder || 0) + 1;
          } else break;
        }
      } else {
        const newId = generateUUID();
        current.groupId = newId;
        current.groupOrder = 1;
      }
    }
    setExercises(updated);
  };

  const addSet = (exerciseIndex: number) => {
    const updated = [...exercises];
    const lastSet =
      updated[exerciseIndex].sets[updated[exerciseIndex].sets.length - 1];
    updated[exerciseIndex].sets.push({
      reps: lastSet?.reps || 0,
      weight: lastSet?.weight || 0,
      type: "normal",
      unit: profile.weight_unit,
    });
    setExercises(updated);
  };

  const updateSet = (
    exerciseIndex: number,
    setIndex: number,
    field: keyof ExerciseSet,
    value: any
  ) => {
    const updated = [...exercises];
    const set = updated[exerciseIndex].sets[setIndex];
    
    if (field === "type") {
      set.type = value as SetType;
    } else if (field === "unit") {
      set.unit = value as "kg" | "lbs";
    } else {
      set[field] = parseFloat(value) || 0;
    }
    setExercises(updated);
  };

  const getGroupLabel = (exercise: Exercise) => {
    if (!exercise.groupId) return null;
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const groupIds = Array.from(
      new Set(exercises.filter((ex) => ex.groupId).map((ex) => ex.groupId))
    );
    const groupIndex = groupIds.indexOf(exercise.groupId);
    const groupLetter = alphabet[groupIndex % 26];
    return `${groupLetter}${exercise.groupOrder}`;
  };

  const showXPAnimation = (xp: number) => {
    setEarnedXP(xp);
    setShowXPModal(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    xpScale.setValue(0);
    Animated.spring(xpScale, {
      toValue: 1,
      tension: 50,
      friction: 3,
      useNativeDriver: true,
    }).start();

    setTimeout(() => {
      setShowXPModal(false);
    }, 2000);
  };

  const saveWorkout = async () => {
    const validExercises = exercises.filter(
      (ex) => ex.name.trim() !== "" && ex.sets.length > 0
    );

    if (validExercises.length === 0) {
      Alert.alert("Error", "Please add at least one exercise with sets.");
      return;
    }

    try {
      const today = new Date().toISOString().split("T")[0];
      await addWorkoutLog({
        date: today,
        name: "Workout", 
        exercises: validExercises,
      });

      const xpGained = validExercises.reduce((total, ex) => {
        return total + ex.sets.reduce((setTotal, set) => {
          let setXP = 10; // Base XP
          if (set.type === 'dropset') setXP = 15;
          if (set.type === 'failure') setXP = 12;
          if (set.type === 'warmup') setXP = 5;
          return setTotal + setXP;
        }, 0);
      }, 0);
      
      resetExercise();
      setShowExerciseModal(false);
      showXPAnimation(xpGained);
    } catch (error: any) {
      Alert.alert("Error", error.message || "Failed to save workout.");
    }
  };

  const [protein, setProtein] = useState<string>("");
  const [carbs, setCarbs] = useState<string>("");
  const [fats, setFats] = useState<string>("");

  const calculateCalories = () => {
    const p = parseFloat(protein) || 0;
    const c = parseFloat(carbs) || 0;
    const f = parseFloat(fats) || 0;
    return p * 4 + c * 4 + f * 9;
  };

  const saveNutrition = () => {
    const p = parseFloat(protein) || 0;
    const c = parseFloat(carbs) || 0;
    const f = parseFloat(fats) || 0;

    if (p === 0 && c === 0 && f === 0) return;

    const today = new Date().toISOString().split("T")[0];
    addNutritionLog({
      date: today,
      protein: p,
      carbs: c,
      fats: f,
      calories: calculateCalories(),
    });

    const xpGained = 50;
    addXP(xpGained);

    setProtein("");
    setCarbs("");
    setFats("");
    setShowNutritionModal(false);
    showXPAnimation(xpGained);
  };

  const todayActivity = getTodayActivity();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient 
        colors={["#1A1A1A", "#0F0F0F"]} 
        style={StyleSheet.absoluteFill} 
        pointerEvents="none"
      />

      <View style={styles.header}>
        <Text style={styles.title}>Log Activity</Text>
      </View>

      <View style={[styles.tabs, { zIndex: 10 }]}>
        <TouchableOpacity
          style={[styles.tab, activeTab === "workout" && styles.tabActive]}
          onPress={() => setActiveTab("workout")}
        >
          <Dumbbell
            color={activeTab === "workout" ? "#FFF" : "#999"}
            size={20}
          />
          <Text
            style={[styles.tabText, activeTab === "workout" && styles.tabTextActive]}
          >
            Workout
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === "nutrition" && styles.tabActive]}
          onPress={() => setActiveTab("nutrition")}
        >
          <Apple color={activeTab === "nutrition" ? "#FFF" : "#999"} size={20} />
          <Text
            style={[
              styles.tabText,
              activeTab === "nutrition" && styles.tabTextActive,
            ]}
          >
            Nutrition
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        <View style={styles.todayCard}>
          <Text style={styles.todayTitle}>Today&apos;s Progress</Text>
          <View style={styles.todayRow}>
            <View style={styles.todayItem}>
              <Dumbbell
                color={todayActivity.hasWorkout ? "#00D47E" : "#666"}
                size={24}
              />
              <Text
                style={[
                  styles.todayLabel,
                  todayActivity.hasWorkout && styles.todayLabelComplete,
                ]}
              >
                Workout {todayActivity.hasWorkout ? "✓" : ""}
              </Text>
            </View>
            <View style={styles.todayItem}>
              <Apple
                color={todayActivity.hasNutrition ? "#00D47E" : "#666"}
                size={24}
              />
              <Text
                style={[
                  styles.todayLabel,
                  todayActivity.hasNutrition && styles.todayLabelComplete,
                ]}
              >
                Nutrition {todayActivity.hasNutrition ? "✓" : ""}
              </Text>
            </View>
          </View>
        </View>

        {activeTab === "workout" && (
          <View style={styles.content}>
            <View style={styles.summaryList}>
              {(() => {
                const todayExercises = workoutLogs
                  .filter((w) => w.date.split("T")[0] === new Date().toISOString().split("T")[0])
                  .flatMap((w) => 
                    w.exercises.map((ex) => ({
                      ...ex,
                      workoutId: w.id,
                      time: new Date(w.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    }))
                  );

                return todayExercises.map((exercise, idx) => {
                  const isGrouped = !!exercise.groupId;
                  const prevExercise = todayExercises[idx - 1];
                  const nextExercise = todayExercises[idx + 1];
                  
                  const isFirstInGroup = isGrouped && (
                    !prevExercise || 
                    prevExercise.workoutId !== exercise.workoutId || 
                    prevExercise.groupId !== exercise.groupId
                  );
                  
                  const isLastInGroup = isGrouped && (
                    !nextExercise || 
                    nextExercise.workoutId !== exercise.workoutId || 
                    nextExercise.groupId !== exercise.groupId
                  );

                  // Calculate group label (A1, B2 etc)
                  const getFeedGroupLabel = () => {
                    if (!exercise.groupId) return null;
                    const workout = workoutLogs.find(w => w.id === exercise.workoutId);
                    if (!workout) return null;
                    
                    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
                    const groupIds = Array.from(
                      new Set(workout.exercises.filter((ex) => ex.groupId).map((ex) => ex.groupId))
                    );
                    const groupIndex = groupIds.indexOf(exercise.groupId);
                    const groupLetter = alphabet[groupIndex % 26];
                    return `${groupLetter}${exercise.groupOrder}`;
                  };

                  const groupLabel = getFeedGroupLabel();

                  return (
                    <View 
                      key={`${exercise.workoutId}-${idx}`} 
                      style={[
                        styles.summaryCard,
                        isGrouped && styles.summaryCardGrouped,
                        isFirstInGroup && styles.summaryCardGroupedFirst,
                        isLastInGroup && styles.summaryCardGroupedLast
                      ]}
                    >
                      {isGrouped && !isFirstInGroup && (
                        <View style={styles.summaryGroupConnector} />
                      )}
                      <View style={styles.summaryHeader}>
                        <View style={styles.exerciseIconContainer}>
                          <Dumbbell color="#FF6B35" size={16} />
                        </View>
                        <View style={styles.summaryTitleContainer}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            {groupLabel && (
                              <View style={[styles.groupBadge, { paddingHorizontal: 6, paddingVertical: 2 }]}>
                                <Text style={[styles.groupBadgeText, { fontSize: 10 }]}>{groupLabel}</Text>
                              </View>
                            )}
                            <Text style={styles.summaryTitle}>{exercise.name}</Text>
                          </View>
                          <Text style={styles.summaryTime}>{exercise.time}</Text>
                        </View>
                        {isGrouped && isFirstInGroup && (
                          <View style={styles.supersetBadge}>
                            <Layers color="#FF6B35" size={12} />
                            <Text style={styles.supersetBadgeText}>Superset</Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.summarySetsList}>
                        {exercise.sets.map((set, sIdx) => (
                          <View key={sIdx} style={styles.summarySetRow}>
                            <Text style={styles.summarySetNum}>S{sIdx + 1}</Text>
                            <Text style={styles.summarySetDetails}>
                              {set.weight}{set.unit} × {set.reps} reps
                            </Text>
                            {set.type !== "normal" && (
                              <Text style={styles.setTypeBadge}>{set.type.charAt(0).toUpperCase()}</Text>
                            )}
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                });
              })()}

              {workoutLogs.filter((w) => w.date.split("T")[0] === new Date().toISOString().split("T")[0]).length === 0 && (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>No exercises logged today yet.</Text>
                </View>
              )}
            </View>

            <Text style={styles.sectionTitle}>Log Your Training</Text>
            <Text style={styles.sectionDescription}>
              Track single exercises or create supersets and giant sets
            </Text>
            <View style={styles.addButtonsRow}>
              <TouchableOpacity
                style={[styles.addButton, { flex: 1 }]}
                onPress={() => {
                  resetExercise();
                  setShowExerciseModal(true);
                }}
              >
                <Plus color="#FFF" size={20} />
                <Text style={styles.addButtonText}>Exercise</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.addButton, { flex: 1, backgroundColor: "#2A2A2A", borderColor: "#FF6B35" }]}
                onPress={() => {
                  resetExercise();
                  addExercise(true); // Initialize with a group
                  setShowExerciseModal(true);
                }}
              >
                <Layers color="#FF6B35" size={20} />
                <Text style={[styles.addButtonText, { color: "#FF6B35" }]}>Group</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {activeTab === "nutrition" && (
          <View style={styles.content}>
            <Text style={styles.sectionTitle}>Log Your Nutrition</Text>
            <Text style={styles.sectionDescription}>
              Track your macros to maintain consistency and earn XP
            </Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => setShowNutritionModal(true)}
            >
              <Plus color="#FFF" size={24} />
              <Text style={styles.addButtonText}>Add Nutrition</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* --- WORKOUT MODAL --- */}
      <Modal
        visible={showExerciseModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowExerciseModal(false)}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Add Exercise / Group</Text>
                  <TouchableOpacity
                    onPress={toggleWeightUnit}
                    style={styles.unitToggle}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.unitToggleText}>
                      Unit: {profile.weight_unit.toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={() => setShowExerciseModal(false)} activeOpacity={0.7}>
                  <X color="#FFF" size={24} />
                </TouchableOpacity>
              </View>

              <ScrollView 
                style={styles.modalScroll}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 40 }}
              >
              {exercises.map((exercise, exerciseIndex) => {
                const isGrouped = !!exercise.groupId;
                const prevExercise = exercises[exerciseIndex - 1];
                const nextExercise = exercises[exerciseIndex + 1];
                const isFirstInGroup = isGrouped && (!prevExercise || prevExercise.groupId !== exercise.groupId);
                const isLastInGroup = isGrouped && (!nextExercise || nextExercise.groupId !== exercise.groupId);

                return (
                  <View 
                    key={exercise.id} 
                    style={[
                      styles.exerciseCard,
                      isGrouped && styles.exerciseCardGrouped,
                      isFirstInGroup && styles.exerciseCardGroupedFirst,
                      isLastInGroup && styles.exerciseCardGroupedLast
                    ]}
                  >
                    {isGrouped && !isFirstInGroup && (
                      <View style={styles.groupConnector} />
                    )}
                    <View style={styles.exerciseHeader}>
                       {exercise.groupId && (
                      <View style={styles.groupBadge}>
                        <Text style={styles.groupBadgeText}>{getGroupLabel(exercise)}</Text>
                      </View>
                    )}
                    <TouchableOpacity
                      style={styles.exerciseNameInput}
                      activeOpacity={0.7}
                      onPress={() => {
                        setActiveExerciseIndex(exerciseIndex);
                        setPickerSearch(exercise.name);
                        setShowPicker(true);
                      }}
                    >
                      <Text style={{ 
                        color: exercise.name ? "#FFF" : "#666", 
                        fontSize: 16, 
                        fontWeight: "600" 
                      }}>
                        {exercise.name || "Select Exercise"}
                      </Text>
                    </TouchableOpacity>
                    <View style={styles.exerciseActions}>
                      <TouchableOpacity
                        style={[
                          styles.groupToggleButton,
                          exercise.groupId && styles.groupToggleButtonActive,
                        ]}
                        onPress={() => toggleExerciseGrouping(exerciseIndex)}
                      >
                        <Layers
                          color={exercise.groupId ? "#FF6B35" : "#666"}
                          size={18}
                        />
                      </TouchableOpacity>
                      {exercises.length > 1 && (
                        <TouchableOpacity
                          onPress={() => removeExercise(exerciseIndex)}
                          style={styles.removeExerciseButton}
                        >
                          <X color="#FF4444" size={18} />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {exercise.sets.map((set, setIndex) => (
                    <View key={setIndex} style={styles.setRow}>
                      <TouchableOpacity
                        style={[styles.modalSetTypeBadge, styles[`setType_${set.type}`]]}
                        onPress={() => {
                          const types: SetType[] = [
                            "normal",
                            "warmup",
                            "dropset",
                            "failure",
                          ];
                          const currentIndex = types.indexOf(set.type);
                          const nextType =
                            types[(currentIndex + 1) % types.length];
                          updateSet(exerciseIndex, setIndex, "type", nextType);
                        }}
                      >
                        <Text style={styles.modalSetTypeText}>
                          {set.type === "normal"
                            ? setIndex + 1
                            : set.type[0].toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                      <TextInput
                        style={styles.setInput}
                        placeholder="Reps"
                        placeholderTextColor="#666"
                        keyboardType="numeric"
                        value={set.reps > 0 ? set.reps.toString() : ""}
                        onChangeText={(text) =>
                          updateSet(exerciseIndex, setIndex, "reps", text)
                        }
                      />
                      <TextInput
                        style={styles.setInput}
                        placeholder="Weight"
                        placeholderTextColor="#666"
                        keyboardType="numeric"
                        value={set.weight > 0 ? set.weight.toString() : ""}
                        onChangeText={(text) =>
                          updateSet(exerciseIndex, setIndex, "weight", text)
                        }
                      />
                      <Text style={styles.unit}>{profile.weight_unit}</Text>
                    </View>
                  ))}

                  <TouchableOpacity
                    style={styles.addSetButton}
                    onPress={() => addSet(exerciseIndex)}
                    activeOpacity={0.6}
                  >
                    <Plus color="#FF6B35" size={16} />
                    <Text style={styles.addSetText}>Add Set</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
              
              <TouchableOpacity
                style={styles.addExerciseSubButton}
                onPress={() => addExercise(false)}
                activeOpacity={0.7}
              >
                <Plus color="#999" size={20} />
                <Text style={styles.addExerciseSubText}>Add Exercise to Group / Workout</Text>
              </TouchableOpacity>
            </ScrollView>

            <TouchableOpacity style={styles.saveButton} onPress={saveWorkout} activeOpacity={0.8}>
              <Check color="#FFF" size={24} />
              <Text style={styles.saveButtonText}>Save Exercise</Text>
            </TouchableOpacity>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* --- EXERCISE PICKER MODAL (New) --- */}
      <Modal
        visible={showPicker}
        animationType="slide"
        presentationStyle="pageSheet" 
        onRequestClose={closePicker}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View style={{ flex: 1, backgroundColor: '#0F0F0F', paddingTop: 20 }}>
            <View style={{ 
              flexDirection: 'row', 
              justifyContent: 'space-between', 
              alignItems: 'center', 
              padding: 20,
              borderBottomWidth: 1,
              borderBottomColor: '#2A2A2A'
            }}>
              <Text style={{ fontSize: 20, fontWeight: '700', color: '#FFF' }}>Select Exercise</Text>
              <TouchableOpacity onPress={closePicker} activeOpacity={0.7}>
                <Text style={{ color: "#FF6B35", fontSize: 16, fontWeight: "600" }}>Close</Text>
              </TouchableOpacity>
            </View>

          {/* Search Bar */}
          <View style={{ padding: 16 }}>
            <View style={{ 
              flexDirection: 'row', 
              backgroundColor: '#2A2A2A', 
              padding: 12, 
              borderRadius: 12, 
              alignItems: 'center',
              gap: 10 
            }}>
              <Search size={20} color="#666" />
              <TextInput
                style={{ flex: 1, color: '#FFF', fontSize: 16 }}
                placeholder="Search exercises..."
                placeholderTextColor="#666"
                value={pickerSearch}
                onChangeText={setPickerSearch}
                autoFocus
              />
            </View>
          </View>

          {/* List */}
          {isLoading && filteredExercises.length === 0 ? (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator size="large" color="#FF6B35" />
              <Text style={{ color: '#999', marginTop: 12 }}>Loading exercises...</Text>
            </View>
          ) : (
            <FlatList
              data={filteredExercises}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ padding: 16 }}
              keyboardShouldPersistTaps="handled" 
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={{ 
                    paddingVertical: 16, 
                    borderBottomWidth: 1, 
                    borderBottomColor: '#2A2A2A',
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                  onPress={() => handleSelectExercise(item)}
                >
                  <View>
                    <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '600' }}>{item.name}</Text>
                    {item.target_muscle && (
                      <Text style={{ color: '#666', fontSize: 12, marginTop: 4 }}>
                        {item.target_muscle} • {item.category}
                      </Text>
                    )}
                  </View>
                  <Plus size={20} color="#333" />
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={{ padding: 20, alignItems: 'center' }}>
                  <Text style={{ color: '#999', marginBottom: 16, textAlign: 'center' }}>
                    {pickerSearch.length > 0 
                      ? `No results for "${pickerSearch}"` 
                      : "Start typing to search or create an exercise"}
                  </Text>
                  {pickerSearch.trim().length > 0 && (
                    <TouchableOpacity 
                      style={{ 
                        backgroundColor: 'rgba(255, 107, 53, 0.1)', 
                        paddingHorizontal: 20, 
                        paddingVertical: 12, 
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: '#FF6B35'
                      }}
                      onPress={handleCreateExercise}
                    >
                      <Text style={{ color: '#FF6B35', fontWeight: '700', fontSize: 16 }}>
                        + Create "{pickerSearch}"
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              }
            />
          )}
        </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* --- NUTRITION MODAL --- */}
      <Modal
        visible={showNutritionModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowNutritionModal(false)}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Log Nutrition</Text>
                <TouchableOpacity onPress={() => setShowNutritionModal(false)} activeOpacity={0.7}>
                  <X color="#FFF" size={24} />
                </TouchableOpacity>
              </View>

              <ScrollView 
                style={styles.modalScroll}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 40 }}
              >
              <View style={styles.nutritionCard}>
                <Text style={styles.nutritionLabel}>Protein (g)</Text>
                <TextInput
                  style={styles.nutritionInput}
                  placeholder="0"
                  placeholderTextColor="#666"
                  keyboardType="numeric"
                  value={protein}
                  onChangeText={setProtein}
                />
              </View>

              <View style={styles.nutritionCard}>
                <Text style={styles.nutritionLabel}>Carbs (g)</Text>
                <TextInput
                  style={styles.nutritionInput}
                  placeholder="0"
                  placeholderTextColor="#666"
                  keyboardType="numeric"
                  value={carbs}
                  onChangeText={setCarbs}
                />
              </View>

              <View style={styles.nutritionCard}>
                <Text style={styles.nutritionLabel}>Fats (g)</Text>
                <TextInput
                  style={styles.nutritionInput}
                  placeholder="0"
                  placeholderTextColor="#666"
                  keyboardType="numeric"
                  value={fats}
                  onChangeText={setFats}
                />
              </View>

              <View style={styles.caloriesCard}>
                <Text style={styles.caloriesLabel}>Total Calories</Text>
                <Text style={styles.caloriesValue}>
                  {calculateCalories().toFixed(0)} kcal
                </Text>
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.saveButton} onPress={saveNutrition} activeOpacity={0.8}>
              <Check color="#FFF" size={24} />
              <Text style={styles.saveButtonText}>Save Nutrition</Text>
            </TouchableOpacity>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={showXPModal} transparent animationType="fade">
        <View style={styles.xpModalOverlay}>
          <Animated.View
            style={[
              styles.xpModal,
              {
                transform: [{ scale: xpScale }],
              },
            ]}
          >
            <LinearGradient
              colors={["#FF6B35", "#E85A2C"]}
              style={styles.xpModalGradient}
            >
              <Zap color="#FFF" size={48} fill="#FFF" />
              <Text style={styles.xpModalText}>+{earnedXP} XP</Text>
            </LinearGradient>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F0F0F",
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "700" as const,
    color: "#FFF",
  },
  tabs: {
    flexDirection: "row",
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: "#1A1A1A",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  tabActive: {
    backgroundColor: "#FF6B35",
    borderColor: "#FF6B35",
  },
  tabText: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#999",
  },
  tabTextActive: {
    color: "#FFF",
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 0,
  },
  todayCard: {
    backgroundColor: "#1A1A1A",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#2A2A2A",
  },
  todayTitle: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFF",
    marginBottom: 16,
  },
  todayRow: {
    flexDirection: "row",
    gap: 20,
  },
  todayItem: {
    flex: 1,
    alignItems: "center",
    gap: 8,
  },
  todayLabel: {
    fontSize: 13,
    color: "#666",
    fontWeight: "600" as const,
  },
  todayLabelComplete: {
    color: "#00D47E",
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  summaryList: {
    width: '100%',
    marginBottom: 20,
  },
  summaryCard: {
    backgroundColor: "#1A1A1A",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#2A2A2A",
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
    position: 'relative',
  },
  summaryCardGrouped: {
    marginBottom: 4,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderLeftColor: '#FF6B35',
  },
  summaryCardGroupedFirst: {
    borderTopLeftRadius: 16,
    marginTop: 8,
  },
  summaryCardGroupedLast: {
    borderBottomLeftRadius: 16,
    marginBottom: 20,
  },
  summaryGroupConnector: {
    position: 'absolute',
    left: -1,
    top: -4,
    width: 4,
    height: 4,
    backgroundColor: '#FF6B35',
    zIndex: 10,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#FFF",
    marginBottom: 8,
    textAlign: "center",
  },
  sectionDescription: {
    fontSize: 14,
    color: "#999",
    textAlign: "center",
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  exerciseIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "rgba(255, 107, 53, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  summaryTitleContainer: {
    flex: 1,
  },
  summaryTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  summaryTime: {
    color: "#666",
    fontSize: 12,
    marginTop: 2,
  },
  supersetBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 107, 53, 0.1)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    gap: 4,
  },
  supersetBadgeText: {
    color: "#FF6B35",
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  summarySetsList: {
    gap: 8,
  },
  summarySetRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.03)",
    padding: 8,
    borderRadius: 6,
  },
  summarySetNum: {
    color: "#FF6B35",
    fontSize: 12,
    fontWeight: "700",
    width: 24,
  },
  summarySetDetails: {
    color: "#DDD",
    fontSize: 14,
    flex: 1,
  },
  setTypeBadge: {
    color: "#666",
    fontSize: 10,
    fontWeight: "600",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  emptyState: {
    padding: 40,
    alignItems: "center",
  },
  emptyStateText: {
    color: "#666",
    fontSize: 14,
  },
  addButtonsRow: {
    flexDirection: "row",
    gap: 12,
  },
  addButton: {
    backgroundColor: "#FF6B35",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: "transparent",
  },
  addButtonText: {
    color: "#FFF",
    fontSize: 16,
    fontWeight: "700" as const,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.8)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: "#1A1A1A",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700" as const,
    color: "#FFF",
  },
  modalScroll: {
    padding: 20,
  },
  exerciseCard: {
    backgroundColor: "#222",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
    position: 'relative'
  },
  exerciseCardGrouped: {
    marginBottom: 4,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderLeftColor: '#FF6B35',
  },
  exerciseCardGroupedFirst: {
    borderTopLeftRadius: 12,
    marginTop: 8,
  },
  exerciseCardGroupedLast: {
    borderBottomLeftRadius: 12,
    marginBottom: 20,
  },
  groupConnector: {
    position: 'absolute',
    left: 0,
    top: -4,
    width: 4,
    height: 4,
    backgroundColor: '#FF6B35',
    zIndex: 10,
  },
  exerciseHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  exerciseNameInput: {
    flex: 1,
    backgroundColor: "#2A2A2A",
    padding: 12,
    borderRadius: 8,
    // Add border to look interactive
    borderWidth: 1,
    borderColor: '#333'
  },
  setRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
    backgroundColor: "#2A2A2A",
    padding: 4,
    borderRadius: 10,
  },
  setInput: {
    flex: 1,
    fontSize: 14,
    color: "#FFF",
    backgroundColor: "#333",
    padding: 8,
    borderRadius: 6,
    textAlign: "center",
  },
  exerciseActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  groupToggleButton: {
    padding: 8,
    backgroundColor: "#2A2A2A",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#333",
  },
  groupToggleButtonActive: {
    borderColor: "#FF6B35",
    backgroundColor: "#35221A",
  },
  addExerciseSubButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#1A1A1A",
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2A2A2A",
    borderStyle: "dashed",
    marginBottom: 24,
  },
  addExerciseSubText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#999",
  },
  removeExerciseButton: {
    padding: 8,
    backgroundColor: "#2A2A2A",
    borderRadius: 8,
    marginLeft: 8,
  },
  unit: {
    fontSize: 11,
    fontWeight: "700",
    color: "#888",
    width: 28,
    textAlign: "center",
    textTransform: "uppercase",
  },
  addSetButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    marginTop: 8,
  },
  addSetText: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#FF6B35",
  },
  addExerciseButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#2A2A2A",
    paddingVertical: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  addExerciseText: {
    fontSize: 16,
    fontWeight: "600" as const,
    color: "#FFF",
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#00D47E",
    margin: 20,
    paddingVertical: 16,
    borderRadius: 12,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#FFF",
  },
  unitToggle: {
    marginTop: 4,
    backgroundColor: "#2A2A2A",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  unitToggleText: {
    color: "#FF6B35",
    fontSize: 12,
    fontWeight: "700",
  },
  groupBadge: {
    backgroundColor: "#FF6B35",
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 4,
  },
  groupBadgeText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 14,
  },
  groupButton: {
    padding: 8,
    backgroundColor: "#2A2A2A",
    borderRadius: 10,
    marginRight: 4,
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  groupButtonActive: {
    backgroundColor: "#333",
    borderColor: "#FF6B35",
    borderWidth: 1,
  },
  modalSetTypeBadge: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#333",
    alignItems: "center",
    justifyContent: "center",
  },
  modalSetTypeText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "700",
  },
  setType_normal: {
    backgroundColor: "#2A2A2A",
  },
  setType_warmup: {
    backgroundColor: "#444",
  },
  setType_dropset: {
    backgroundColor: "#FF6B35",
  },
  setType_failure: {
    backgroundColor: "#FF4458",
  },
  nutritionCard: {
    marginBottom: 16,
  },
  nutritionLabel: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#999",
    marginBottom: 8,
  },
  nutritionInput: {
    fontSize: 16,
    color: "#FFF",
    backgroundColor: "#222",
    padding: 16,
    borderRadius: 12,
  },
  caloriesCard: {
    backgroundColor: "#222",
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    marginTop: 8,
    borderWidth: 2,
    borderColor: "#FF6B35",
  },
  caloriesLabel: {
    fontSize: 14,
    fontWeight: "600" as const,
    color: "#999",
    marginBottom: 8,
  },
  caloriesValue: {
    fontSize: 32,
    fontWeight: "700" as const,
    color: "#FF6B35",
  },
  xpModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  xpModal: {
    width: 200,
    height: 200,
    borderRadius: 100,
    overflow: "hidden",
  },
  xpModalGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  xpModalText: {
    fontSize: 36,
    fontWeight: "700" as const,
    color: "#FFF",
  },
});