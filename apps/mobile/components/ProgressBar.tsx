import React from "react";
import { StyleSheet, View } from "react-native";
import { colors } from "../theme/colors";

interface ProgressBarProps {
  received: number;
  sent: number;
  color?: string;
}

export function ProgressBar({ received, sent, color }: ProgressBarProps) {
  const isOverspent = sent > received;
  const ratio = received > 0 ? Math.min(sent / received, 1) : sent > 0 ? 1 : 0;
  const pct = Math.round(ratio * 100);

  return (
    <View style={styles.track}>
      <View
        style={[
          styles.fill,
          {
            width: `${pct}%`,
            backgroundColor: isOverspent ? colors.overspent : color ?? colors.forestGreen,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: 4,
  },
});
