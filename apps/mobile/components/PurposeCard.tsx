import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatMoney } from "../lib/format";
import { colors } from "../theme/colors";
import { Purpose } from "../types";
import { ProgressBar } from "./ProgressBar";

interface PurposeCardProps {
  purpose: Purpose;
  currencySymbol: string;
  onPress?: () => void;
}

export function PurposeCard({ purpose, currencySymbol, onPress }: PurposeCardProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.dot, { backgroundColor: purpose.color }]} />
        <Text style={styles.name} numberOfLines={1}>
          {purpose.name}
        </Text>
      </View>

      <Text
        style={[
          styles.remaining,
          purpose.isOverspent ? styles.remainingOver : styles.remainingOk,
        ]}
      >
        {formatMoney(purpose.remaining, currencySymbol)}
      </Text>
      <Text style={styles.remainingLabel}>
        {purpose.isOverspent ? "over budget" : "left"}
      </Text>

      <ProgressBar received={purpose.received} sent={purpose.sent} color={purpose.color} />

      <View style={styles.footerRow}>
        <Text style={styles.footerText}>{formatMoney(purpose.received, currencySymbol)} in</Text>
        <Text style={styles.footerText}>{formatMoney(purpose.sent, currencySymbol)} out</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 190,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    marginRight: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.85,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  name: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
    flexShrink: 1,
  },
  remaining: {
    fontSize: 22,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  remainingOk: {
    color: colors.ink,
  },
  remainingOver: {
    color: colors.overspent,
  },
  remainingLabel: {
    fontSize: 12,
    color: colors.inkMuted,
    marginBottom: 10,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  footerText: {
    fontSize: 11,
    color: colors.inkMuted,
    fontVariant: ["tabular-nums"],
  },
});
