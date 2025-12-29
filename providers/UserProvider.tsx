import createContextHook from "@nkzw/create-context-hook";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { Session, User } from "@supabase/supabase-js";

export type GenderType = 'male' | 'female' | 'non_binary' | 'prefer_not_to_say';
export type RankTier = 'novice' | 'iron_disciple' | 'gladiator' | 'spartan' | 'titan' | 'olympian';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  total_xp: number;
  gender: GenderType;
  bodyweight: number;
  weight_unit: "kg" | "lbs";
  current_rank: RankTier;
  current_streak: number;
}

const DEFAULT_PROFILE: UserProfile = {
  id: "",
  username: "Iron Forger",
  email: "",
  total_xp: 0,
  gender: "prefer_not_to_say",
  bodyweight: 75,
  weight_unit: "kg",
  current_rank: "novice",
  current_streak: 0,
};

export const [UserProvider, useUser] = createContextHook(() => {
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isProfileAlertDismissed, setIsProfileAlertDismissed] = useState(false);
  const queryClient = useQueryClient();

  const isProfileComplete = (p: UserProfile) => {
    return p.bodyweight > 0 && p.gender !== "prefer_not_to_say";
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setIsAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setIsAuthLoading(false);
    });

    // Real-time profile updates
    let profileSubscription: any;
    if (session?.user?.id) {
      profileSubscription = supabase
        .channel(`profile-${session.user.id}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "profiles",
            filter: `id=eq.${session.user.id}`,
          },
          (payload) => {
            queryClient.setQueryData(["user-profile", session.user.id], (old: any) => ({
              ...old,
              ...payload.new,
            }));
          }
        )
        .subscribe();
    }

    return () => {
      subscription.unsubscribe();
      if (profileSubscription) {
        supabase.removeChannel(profileSubscription);
      }
    };
  }, [session?.user?.id]);

  const profileQuery = useQuery({
    queryKey: ["user-profile", session?.user?.id],
    enabled: !!session?.user?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session!.user.id)
        .single();

      if (error) throw error;
      return {
        ...data,
        email: session!.user.email,
      } as UserProfile;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (updates: Partial<UserProfile>) => {
      const { data, error } = await supabase
        .from("profiles")
        .update(updates)
        .eq("id", session!.user.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["user-profile", session?.user?.id], (old: any) => ({
        ...old,
        ...data,
      }));
    },
  });

  useEffect(() => {
    if (profileQuery.data) {
      setProfile(profileQuery.data);
    }
  }, [profileQuery.data]);

  const updateProfile = (updates: Partial<UserProfile>) => {
    saveMutation.mutate(updates);
  };

  const addXP = (amount: number) => {
    const newXP = (profile.total_xp || 0) + amount;
    updateProfile({ total_xp: newXP });
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string, username: string) => {
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
        },
      },
    });

    if (authError) throw authError;
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
      // Reset state and clear query cache
      setProfile(DEFAULT_PROFILE);
      setSession(null);
      queryClient.clear();
    } catch (error) {
      console.error("Error signing out:", error);
      throw error;
    }
  };

  return {
    profile,
    isAuthenticated: !!session,
    isLoading: isAuthLoading || profileQuery.isLoading,
    isProfileComplete: isProfileComplete(profile),
    isProfileAlertDismissed,
    dismissProfileAlert: () => setIsProfileAlertDismissed(true),
    updateProfile,
    addXP,
    signIn,
    signUp,
    signOut,
  };
});
