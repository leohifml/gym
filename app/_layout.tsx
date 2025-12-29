import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";
import { UserProvider, useUser } from "@/providers/UserProvider";
import { ActivityProvider } from "@/providers/ActivityProvider";
import { ChatsProvider } from "@/providers/ChatsProvider";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function RootLayoutNav() {
  const { profile, isAuthenticated, isLoading } = useUser();
  const segments = useSegments();
  const router = useRouter();

  const isProfileComplete = (profile: any) => {
    if (!profile) return true;
    return profile.bodyweight > 0 && profile.gender !== "prefer_not_to_say";
  };

  useEffect(() => {
    // 1. Wait until the auth state is determined
    if (isLoading) return;

    // 2. Check if we are in an auth screen
    const inAuthGroup = segments[0] === "sign-in" || segments[0] === "sign-up";
    const inCompleteProfile = segments[0] === "complete-profile";

    // 3. Perform navigation in a non-blocking way to ensure the navigator is mounted
    const timeout = setTimeout(() => {
      if (!isAuthenticated && !inAuthGroup) {
        router.replace("/sign-in");
      } else if (isAuthenticated) {
        if (inAuthGroup) {
          router.replace("/(tabs)");
        }
        // Removed force redirect to complete-profile to allow non-blocking app interaction
      }
    }, 1);

    return () => clearTimeout(timeout);
  }, [isAuthenticated, segments, isLoading]);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerBackTitle: "Back" }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        <Stack.Screen name="sign-up" options={{ headerShown: false }} />
        <Stack.Screen name="complete-profile" options={{ headerShown: false }} />
        <Stack.Screen
          name="communities"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: "#1A1A1A" },
            headerTintColor: "#FFFFFF",
            headerShadowVisible: false,
            presentation: "card",
          }}
        />
        <Stack.Screen
          name="chat/[chatId]"
          options={{
            headerShown: false,
            presentation: "card",
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <UserProvider>
        <ActivityProvider>
          <ChatsProvider>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <RootLayoutNav />
            </GestureHandlerRootView>
          </ChatsProvider>
        </ActivityProvider>
      </UserProvider>
    </QueryClientProvider>
  );
}
