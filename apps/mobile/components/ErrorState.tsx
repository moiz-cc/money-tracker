import { CloudOff } from "lucide-react-native";
import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/colors";
import { Button } from "./Button";

interface ErrorStateProps {
  message: string;
  onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <View style={styles.wrap}>
      <CloudOff size={36} color={colors.inkMuted} />
      <Text style={styles.message}>{message}</Text>
      <Button label="Retry" onPress={onRetry} variant="secondary" style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  message: {
    fontSize: 14,
    color: colors.inkMuted,
    marginTop: 12,
    marginBottom: 16,
    textAlign: "center",
  },
  button: {
    minWidth: 140,
  },
});
