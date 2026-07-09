import { router, useLocalSearchParams } from "expo-router";
import { ArrowDownLeft, ArrowUpRight, Trash2, X } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button } from "../../components/Button";
import { ErrorState } from "../../components/ErrorState";
import { LoadingView } from "../../components/LoadingView";
import { Screen } from "../../components/Screen";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../lib/api";
import { formatDate, formatDateTime, formatMoney } from "../../lib/format";
import { transactionsApi } from "../../lib/endpoints";
import { colors } from "../../theme/colors";
import { Transaction } from "../../types";

export default function TransactionReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const currencySymbol = user?.currencySymbol ?? "$";

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const t = await transactionsApi.get(id);
      setTransaction(t);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = () => {
    Alert.alert("Delete this entry?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          setDeleting(true);
          try {
            await transactionsApi.remove(id);
            router.back();
          } catch (err) {
            Alert.alert("Couldn't delete", getApiErrorMessage(err));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <Screen edges={["top", "bottom"]}>
        <LoadingView />
      </Screen>
    );
  }

  if (error || !transaction) {
    return (
      <Screen edges={["top", "bottom"]}>
        <View style={styles.topBar}>
          <View style={{ width: 22 }} />
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <X size={22} color={colors.ink} />
          </Pressable>
        </View>
        <ErrorState message={error ?? "Transaction not found"} onRetry={load} />
      </Screen>
    );
  }

  const isIn = transaction.type === "IN";
  const reference = transaction.id.slice(-8).toUpperCase();

  return (
    <Screen edges={["top", "bottom"]}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Receipt</Text>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <X size={22} color={colors.ink} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.receipt}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: isIn ? colors.receivedSoft : colors.sentSoft },
            ]}
          >
            {isIn ? (
              <ArrowDownLeft size={28} color={colors.received} />
            ) : (
              <ArrowUpRight size={28} color={colors.sent} />
            )}
          </View>

          <Text style={styles.typeLabel}>{isIn ? "Money Received" : "Money Sent"}</Text>
          <Text style={[styles.amount, { color: isIn ? colors.received : colors.sent }]}>
            {isIn ? "+" : "-"}
            {formatMoney(transaction.amount, currencySymbol)}
          </Text>

          <View style={styles.dashedDivider} />

          <View style={styles.detailRows}>
            <DetailRow label="Purpose">
              <View style={styles.purposeValue}>
                {transaction.purpose ? (
                  <View style={[styles.dot, { backgroundColor: transaction.purpose.color }]} />
                ) : null}
                <Text style={styles.detailValue}>{transaction.purpose?.name ?? "—"}</Text>
              </View>
            </DetailRow>

            <DetailRow label="Date">
              <Text style={styles.detailValue}>{formatDate(transaction.date)}</Text>
            </DetailRow>

            {transaction.recipient ? (
              <DetailRow label={isIn ? "Received from" : "Sent to"}>
                <Text style={styles.detailValue}>{transaction.recipient}</Text>
              </DetailRow>
            ) : null}

            {transaction.note ? (
              <DetailRow label="Note">
                <Text style={styles.detailValue}>{transaction.note}</Text>
              </DetailRow>
            ) : null}

            <DetailRow label="Reference">
              <Text style={[styles.detailValue, styles.mono]}>{reference}</Text>
            </DetailRow>

            <DetailRow label="Logged">
              <Text style={styles.detailValue}>{formatDateTime(transaction.createdAt)}</Text>
            </DetailRow>
          </View>

          <View style={styles.dashedDivider} />

          <Text style={styles.footerNote}>Kept safe in Money Tracker</Text>
        </View>

        <Button
          label="View purpose"
          variant="secondary"
          onPress={() => router.push(`/purpose/${transaction.purposeId}`)}
          style={styles.actionBtn}
        />

        <Pressable style={styles.deleteRow} onPress={confirmDelete} disabled={deleting}>
          <Trash2 size={16} color={colors.sent} />
          <Text style={styles.deleteText}>{deleting ? "Deleting…" : "Delete this entry"}</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  topBarTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.ink,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    alignItems: "center",
  },
  receipt: {
    width: "100%",
    backgroundColor: colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 28,
    paddingHorizontal: 24,
    alignItems: "center",
    marginTop: 8,
    marginBottom: 20,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  typeLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.inkMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  amount: {
    fontSize: 38,
    fontWeight: "800",
    marginTop: 6,
    fontVariant: ["tabular-nums"],
  },
  dashedDivider: {
    width: "100%",
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    marginVertical: 20,
  },
  detailRows: {
    width: "100%",
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14,
  },
  detailLabel: {
    fontSize: 13,
    color: colors.inkMuted,
    flex: 1,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink,
    flex: 1.4,
    textAlign: "right",
  },
  mono: {
    fontVariant: ["tabular-nums"],
    letterSpacing: 1,
  },
  purposeValue: {
    flex: 1.4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  footerNote: {
    fontSize: 12,
    color: colors.inkMuted,
    fontStyle: "italic",
  },
  actionBtn: {
    width: "100%",
  },
  deleteRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginTop: 12,
  },
  deleteText: {
    color: colors.sent,
    fontSize: 14,
    fontWeight: "700",
    marginLeft: 8,
  },
});
