import { Redirect, Stack } from "expo-router";
import React from "react";
import { useAuth } from "../../context/AuthContext";
import { LoadingView } from "../../components/LoadingView";

export default function AuthLayout() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <LoadingView />;
  if (isAuthenticated) return <Redirect href="/" />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
    </Stack>
  );
}
