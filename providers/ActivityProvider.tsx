import createContextHook from "@nkzw/create-context-hook";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useMemo, useCallback } from "react";
import { supabase } from "../lib/supabase";

export type SetType = "normal" | "warmup" | "dropset" | "failure";

export interface ExerciseSet {
  reps: number;
  weight: number;
  type: SetType;
  unit: "kg" | "lbs";
  rpe?: number;
}

export interface Exercise {
  id: string; // exercise_id in DB (or temp ID for new ones)
  name: string;
  sets: ExerciseSet[];
  groupId?: string;
  groupOrder?: number;
  // Metadata for the picker
  target_muscle?: string;
  category?: string;
}

export interface WorkoutLog {
  id: string; // workout_id in DB
  date: string;
  name: string;
  exercises: Exercise[];
}

export interface NutritionLog {
  id: string;
  date: string;
  protein: number;
  carbs: number;
  fats: number;
  calories: number;
}

export interface DayActivity {
  date: string;
  hasWorkout: boolean;
  hasNutrition: boolean;
  intensity: 0 | 1 | 2 | 3;
}

const getDateKey = (date: Date): string => {
  return date.toISOString().split("T")[0];
};

export const [ActivityProvider, useActivity] = createContextHook(() => {
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [nutritionLogs, setNutritionLogs] = useState<NutritionLog[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // Fetch current user ID for real-time filters
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id || null);
    });
  }, []);

  // Real-time subscriptions
  useEffect(() => {
    if (!userId) return;

    const workoutSubscription = supabase
      .channel("workout-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workouts",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["workout-logs"] });
        }
      )
      .subscribe();

    const nutritionSubscription = supabase
      .channel("nutrition-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "nutrition_logs",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["nutrition-logs"] });
        }
      )
      .subscribe();

    const workoutLogsSubscription = supabase
      .channel("workout-logs-updates")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workout_logs",
          filter: `user_id=eq.${userId}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["workout-logs"] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(workoutSubscription);
      supabase.removeChannel(nutritionSubscription);
      supabase.removeChannel(workoutLogsSubscription);
    };
  }, [userId, queryClient]);

  // 1. FETCH EXERCISES LIST (New Feature)
  const exercisesListQuery = useQuery({
    queryKey: ["exercises-list"],
    queryFn: async () => {
      // Fetches the official list + custom exercises created by this user
      const { data, error } = await supabase
        .from("exercises")
        .select("id, name, target_muscle, category")
        .order("name");
      
      if (error) throw error;
      return data || [];
    },
  });

  const workoutQuery = useQuery({
    queryKey: ["workout-logs"],
    queryFn: async () => {
      const { data: workouts, error: workoutError } = await supabase
        .from("workouts")
        .select(`
          *,
          workout_logs (
            *,
            exercises (*)
          )
        `)
        .order("started_at", { ascending: false });

      if (workoutError) throw workoutError;

      return (workouts || []).map((w: any) => ({
        id: w.id,
        date: w.started_at,
        name: w.name,
        exercises: w.workout_logs.reduce((acc: Exercise[], log: any) => {
          let ex = acc.find((e) => e.id === log.exercise_id);
          if (!ex) {
            ex = {
              id: log.exercise_id,
              name: log.exercises?.name || "Unknown Exercise",
              sets: [],
              groupId: log.group_id,
              groupOrder: log.group_order,
            };
            acc.push(ex);
          }
          ex.sets.push({
            reps: log.reps,
            weight: Number(log.weight),
            unit: log.unit as "kg" | "lbs",
            type: log.set_type,
            rpe: log.rpe,
          });
          return acc;
        }, []),
      }));
    },
  });

  const nutritionQuery = useQuery({
    queryKey: ["nutrition-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("nutrition_logs")
        .select("*")
        .order("log_date", { ascending: false });

      if (error) throw error;
      return (data || []).map((n: any) => ({
        id: n.id,
        date: n.log_date,
        protein: n.protein_g,
        carbs: n.carbs_g,
        fats: n.fats_g,
        calories: n.calories,
      }));
    },
  });

  const saveWorkoutMutation = useMutation({
    mutationFn: async (workout: Omit<WorkoutLog, "id">) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not found");

      // 1. Resolve Exercise IDs
      const exerciseIds: Record<string, string> = {};
      
      for (const ex of workout.exercises) {
        // Skip if name is empty
        if (!ex.name.trim()) continue;

        // Try to find by name first to avoid duplicates
        const { data: existingEx } = await supabase
          .from("exercises")
          .select("id")
          .eq("name", ex.name)
          .maybeSingle();

        if (existingEx) {
          exerciseIds[ex.name] = existingEx.id;
        } else {
          // Create new exercise
          const { data: newEx, error: createError } = await supabase
            .from("exercises")
            .insert({ 
              name: ex.name,
              category: "General", // Default
              created_by: user.id,
              is_custom: true
            })
            .select()
            .single();

          if (createError) throw createError;
          exerciseIds[ex.name] = newEx.id;
        }
      }

      // 2. Create Workout Session
      const { data: workoutData, error: workoutError } = await supabase
        .from("workouts")
        .insert({
          user_id: user.id,
          name: workout.name || "Workout",
          started_at: new Date().toISOString(), // Use current timestamp
          metadata: {
            source: "mobile_app",
            version: "1.0.0",
            total_exercises: workout.exercises.length
          }
        })
        .select()
        .single();

      if (workoutError) throw workoutError;

      // 3. Insert Logs
      const allLogs = workout.exercises.flatMap((ex) => {
        const exerciseId = exerciseIds[ex.name];
        if (!exerciseId) return [];

        return ex.sets.map((set, setIdx) => {
          // Ensure we have a valid numeric weight and reps
          const weight = typeof set.weight === 'string' ? parseFloat(set.weight) : (set.weight || 0);
          const reps = typeof set.reps === 'string' ? parseInt(set.reps) : (set.reps || 0);
          
          return {
            workout_id: workoutData.id,
            exercise_id: exerciseId,
            user_id: user.id,
            set_number: setIdx + 1,
            set_type: set.type || "normal",
            weight: weight,
            unit: set.unit || "kg",
            reps: reps,
            rpe: set.rpe || null,
            group_id: ex.groupId || null,
            group_order: ex.groupOrder || null,
            group_type: ex.groupId ? "superset" : null,
          };
        });
      });

      if (allLogs.length === 0) return workoutData;

      const { error: logsError } = await supabase
        .from("workout_logs")
        .insert(allLogs);

      if (logsError) {
        console.error("Workout logs insert error:", logsError);
        // Cleanup the empty workout if logs fail
        await supabase.from("workouts").delete().eq("id", workoutData.id);
        throw logsError;
      }

      return workoutData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workout-logs"] });
      queryClient.invalidateQueries({ queryKey: ["heatmap-data"] });
      queryClient.invalidateQueries({ queryKey: ["exercises-list"] });
    },
  });

  const saveNutritionMutation = useMutation({
    mutationFn: async (log: Omit<NutritionLog, "id">) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const { data, error } = await supabase
        .from("nutrition_logs")
        .upsert({
          user_id: user.id,
          log_date: log.date,
          protein_g: log.protein,
          carbs_g: log.carbs,
          fats_g: log.fats,
          calories: log.calories,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["nutrition-logs"] });
    },
  });

  useEffect(() => {
    if (workoutQuery.data) {
      setWorkoutLogs(workoutQuery.data);
    }
  }, [workoutQuery.data]);

  useEffect(() => {
    if (nutritionQuery.data) {
      setNutritionLogs(nutritionQuery.data);
    }
  }, [nutritionQuery.data]);

  const heatmapData = useMemo(() => {
    const activityMap = new Map<string, DayActivity>();

    workoutLogs.forEach((log) => {
      const dateKey = log.date.split("T")[0];
      const existing = activityMap.get(dateKey);
      activityMap.set(dateKey, {
        date: dateKey,
        hasWorkout: true,
        hasNutrition: existing?.hasNutrition || false,
        intensity: 0,
      });
    });

    nutritionLogs.forEach((log) => {
      const existing = activityMap.get(log.date);
      activityMap.set(log.date, {
        date: log.date,
        hasWorkout: existing?.hasWorkout || false,
        hasNutrition: true,
        intensity: 0,
      });
    });

    activityMap.forEach((activity, date) => {
      let intensity: 0 | 1 | 2 | 3 = 0;
      if (activity.hasNutrition && !activity.hasWorkout) intensity = 1;
      if (activity.hasWorkout && !activity.hasNutrition) intensity = 2;
      if (activity.hasWorkout && activity.hasNutrition) intensity = 3;
      activityMap.set(date, { ...activity, intensity });
    });

    return activityMap;
  }, [workoutLogs, nutritionLogs]);

  const addWorkoutLog = async (log: Omit<WorkoutLog, "id">) => {
    return await saveWorkoutMutation.mutateAsync(log);
  };

  const addNutritionLog = (log: Omit<NutritionLog, "id">) => {
    saveNutritionMutation.mutate(log);
  };

  const getTodayActivity = (): DayActivity => {
    const today = getDateKey(new Date());
    return (
      heatmapData.get(today) || {
        date: today,
        hasWorkout: false,
        hasNutrition: false,
        intensity: 0,
      }
    );
  };

  const getCurrentStreak = useCallback((): number => {
    let streak = 0;
    const checkDate = new Date();
    checkDate.setHours(0, 0, 0, 0);
    
    // Check if we have activity today
    const todayKey = getDateKey(checkDate);
    const hasActivityToday = heatmapData.has(todayKey);
    
    // If no activity today, check yesterday to see if streak is still alive
    if (!hasActivityToday) {
      checkDate.setDate(checkDate.getDate() - 1);
    }
    
    // Count backwards
    while (true) {
      const dateKey = getDateKey(checkDate);
      if (heatmapData.has(dateKey)) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
    
    return streak;
  }, [heatmapData]);

  return {
    workoutLogs,
    nutritionLogs,
    heatmapData,
    addWorkoutLog,
    addNutritionLog,
    getTodayActivity,
    getCurrentStreak,
    availableExercises: exercisesListQuery.data || [], // EXPORTED HERE
    isLoading: workoutQuery.isLoading || nutritionQuery.isLoading || exercisesListQuery.isLoading,
  };
});