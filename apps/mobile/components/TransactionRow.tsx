import { ArrowDownLeft, ArrowUpRight } from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatDateShort } from "../lib/format";
import { formatMoney } from "../lib/format";
import { colors } from "../theme/colors";
import { Transaction } from "../types";

interface TransactionRowProps {
  transaction: Transaction;
  currencySymbol: string;
  showPurpose?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}

export function TransactionRow({
  transaction,
  currencySymbol,
  showPurpose,
  onPress,
  onLongPress,
}: TransactionRowProps) {
  const isIn = transaction.type === "IN";

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={[styles.iconWrap, { backgroundColor: isIn ? colors.receivedSoft : colors.sentSoft }]}>
        {isIn ? (
          <ArrowDownLeft size={18} color={colors.received} />
        ) : (
          <ArrowUpRight size={18} color={colors.sent} />
        )}
      </View>

      <View style={styles.middle}>
        <Text style={styles.title} numberOfLines={1}>
          {transaction.note ||
            (isIn ? transaction.recipient || "Received" : transaction.recipient || "Sent")}
        </Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {showPurpose && transaction.purpose ? `${transaction.purpose.name} · ` : ""}
          {formatDateShort(transaction.date)}
          {transaction.recipient ? ` · ${isIn ? "from" : "to"} ${transaction.recipient}` : ""}
        </Text>
      </View>

      <Text style={[styles.amount, { color: isIn ? colors.received : colors.sent }]}>
        {isIn ? "+" : "-"}
        {formatMoney(transaction.amount, currencySymbol)}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 4,
    minHeight: 44,
  },
  pressed: {
    opacity: 0.7,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  middle: {
    flex: 1,
    marginRight: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
  },
  subtitle: {
    fontSize: 12,
    color: colors.inkMuted,
    marginTop: 2,
  },
  amount: {
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
