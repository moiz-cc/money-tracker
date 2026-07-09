import { router, useFocusEffect } from "expo-router";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingView } from "../../components/LoadingView";
import { Screen } from "../../components/Screen";
import { TransactionRow } from "../../components/TransactionRow";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../lib/api";
import { currentMonthValue, formatMoney, monthLabel, shiftMonth } from "../../lib/format";
import { purposesApi, transactionsApi } from "../../lib/endpoints";
import { colors } from "../../theme/colors";
import { Purpose, Transaction } from "../../types";

interface PurposeMonthTotal {
  purpose: Purpose;
  received: number;
  sent: number;
  remaining: number;
  isOverspent: boolean;
}

function monthOf(dateIso: string): string {
  return dateIso.slice(0, 7);
}

function sumByType(txns: Transaction[], type: "IN" | "OUT"): number {
  return txns.filter((t) => t.type === type).reduce((sum, t) => sum + t.amount, 0);
}

export default function SummaryScreen() {
  const { user } = useAuth();
  const currencySymbol = user?.currencySymbol ?? "$";

  const [month, setMonth] = useState(currentMonthValue());
  const [purposes, setPurposes] = useState<Purpose[]>([]);
  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedPurposeId, setExpandedPurposeId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [purposeList, txns] = await Promise.all([purposesApi.list(), transactionsApi.list()]);
      setPurposes(purposeList);
      setAllTransactions(txns);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const monthTxns = useMemo(
    () => allTransactions.filter((t) => monthOf(t.date) === month),
    [allTransactions, month]
  );
  const priorTxns = useMemo(
    () => allTransactions.filter((t) => monthOf(t.date) < month),
    [allTransactions, month]
  );

  const breakdown = useMemo<PurposeMonthTotal[]>(() => {
    return purposes.map((purpose) => {
      const monthP = monthTxns.filter((t) => t.purposeId === purpose.id);
      const received = sumByType(monthP, "IN");
      const sent = sumByType(monthP, "OUT");
      return {
        purpose,
        received,
        sent,
        remaining: received - sent,
        isOverspent: sent > received,
      };
    });
  }, [purposes, monthTxns]);

  const totals = useMemo(() => {
    const received = sumByType(monthTxns, "IN");
    const sent = sumByType(monthTxns, "OUT");
    const carriedForward = sumByType(priorTxns, "IN") - sumByType(priorTxns, "OUT");
    const totalAvailable = carriedForward + received;
    return { received, sent, carriedForward, totalAvailable, remaining: totalAvailable - sent };
  }, [monthTxns, priorTxns]);

  const isCurrentMonth = month === currentMonthValue();

  return (
    <Screen edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Monthly summary</Text>
        <Text style={styles.headerSubtitle}>Screenshot this to share</Text>
      </View>

      <View style={styles.monthPicker}>
        <Pressable
          onPress={() => {
            setMonth((m) => shiftMonth(m, -1));
            setExpandedPurposeId(null);
          }}
          hitSlop={12}
          style={styles.monthArrow}
        >
          <ChevronLeft size={22} color={colors.ink} />
        </Pressable>
        <Text style={styles.monthLabel}>{monthLabel(month)}</Text>
        <Pressable
          onPress={() => {
            setMonth((m) => shiftMonth(m, 1));
            setExpandedPurposeId(null);
          }}
          hitSlop={12}
          style={styles.monthArrow}
          disabled={isCurrentMonth}
        >
          <ChevronRight size={22} color={isCurrentMonth ? colors.border : colors.ink} />
        </Pressable>
      </View>

      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>{monthLabel(month)} totals</Text>
            </View>

            <Text style={styles.totalAvailableLabel}>Total available this month</Text>
            <Text style={styles.totalAvailableValue}>
              {formatMoney(totals.totalAvailable, currencySymbol)}
            </Text>
            <Text style={styles.totalAvailableBreakdown}>
              {formatMoney(totals.carriedForward, currencySymbol)} carried over +{" "}
              {formatMoney(totals.received, currencySymbol)} received
            </Text>

            <View style={styles.dashedDividerLight} />

            <View style={styles.totalsRow}>
              <View style={styles.totalItem}>
                <Text style={styles.totalLabel}>Received</Text>
                <Text style={[styles.totalValue, { color: colors.receivedSoft }]}>
                  {formatMoney(totals.received, currencySymbol)}
                </Text>
              </View>
              <View style={styles.totalItem}>
                <Text style={styles.totalLabel}>Sent</Text>
                <Text style={[styles.totalValue, { color: colors.sentSoft }]}>
                  {formatMoney(totals.sent, currencySymbol)}
                </Text>
              </View>
              <View style={styles.totalItem}>
                <Text style={styles.totalLabel}>Remaining</Text>
                <Text style={styles.totalValue}>{formatMoney(totals.remaining, currencySymbol)}</Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionTitle}>By purpose</Text>

          {breakdown.every((b) => b.received === 0 && b.sent === 0) ? (
            <EmptyState title="No activity this month" subtitle="Nothing received or sent yet." />
          ) : (
            breakdown.map(({ purpose, received, sent, remaining, isOverspent }) => {
              const isExpanded = expandedPurposeId === purpose.id;
              const purposeTxns = monthTxns.filter((t) => t.purposeId === purpose.id);

              return (
                <View key={purpose.id} style={styles.purposeRow}>
                  <Pressable
                    onPress={() => setExpandedPurposeId(isExpanded ? null : purpose.id)}
                    style={styles.purposeRowHeader}
                  >
                    <View style={[styles.dot, { backgroundColor: purpose.color }]} />
                    <Text style={styles.purposeName}>{purpose.name}</Text>
                    {isOverspent ? <Text style={styles.overspentBadge}>Over budget</Text> : null}
                    {isExpanded ? (
                      <ChevronUp size={18} color={colors.inkMuted} />
                    ) : (
                      <ChevronDown size={18} color={colors.inkMuted} />
                    )}
                  </Pressable>

                  <View style={styles.purposeTotalsRow}>
                    <View style={styles.purposeTotalItem}>
                      <Text style={styles.purposeTotalLabel}>Received</Text>
                      <Text style={[styles.purposeTotalValue, { color: colors.received }]}>
                        {formatMoney(received, currencySymbol)}
                      </Text>
                    </View>
                    <View style={styles.purposeTotalItem}>
                      <Text style={styles.purposeTotalLabel}>Sent</Text>
                      <Text style={[styles.purposeTotalValue, { color: colors.sent }]}>
                        {formatMoney(sent, currencySymbol)}
                      </Text>
                    </View>
                    <View style={styles.purposeTotalItem}>
                      <Text style={styles.purposeTotalLabel}>Remaining</Text>
                      <Text style={[styles.purposeTotalValue, isOverspent && styles.overspent]}>
                        {formatMoney(remaining, currencySymbol)}
                      </Text>
                    </View>
                  </View>

                  {isExpanded ? (
                    <View style={styles.purposeTxnList}>
                      {purposeTxns.length === 0 ? (
                        <Text style={styles.purposeTxnEmpty}>
                          No transactions for {purpose.name} in {monthLabel(month)}.
                        </Text>
                      ) : (
                        purposeTxns.map((t) => (
                          <TransactionRow
                            key={t.id}
                            transaction={t}
                            currencySymbol={currencySymbol}
                            onPress={() => router.push(`/transaction/${t.id}`)}
                          />
                        ))
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.ink,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.inkMuted,
    marginTop: 2,
  },
  monthPicker: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
    marginBottom: 8,
  },
  monthArrow: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  monthLabel: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.ink,
    marginHorizontal: 16,
    minWidth: 160,
    textAlign: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: colors.forestGreen,
    borderRadius: 20,
    padding: 20,
    marginTop: 8,
    marginBottom: 24,
  },
  cardHeaderRow: {
    marginBottom: 16,
  },
  cardTitle: {
    color: colors.white,
    fontSize: 16,
    fontWeight: "700",
  },
  totalAvailableLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    marginBottom: 4,
  },
  totalAvailableValue: {
    color: colors.white,
    fontSize: 30,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  totalAvailableBreakdown: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    marginTop: 4,
  },
  dashedDividerLight: {
    borderBottomWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(255,255,255,0.25)",
    marginVertical: 18,
  },
  totalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  totalItem: {
    flex: 1,
  },
  totalLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    marginBottom: 4,
  },
  totalValue: {
    color: colors.white,
    fontSize: 18,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.ink,
    marginBottom: 12,
  },
  purposeRow: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  purposeRowHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  purposeName: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink,
  },
  overspentBadge: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.overspent,
    backgroundColor: colors.sentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: "hidden",
  },
  overspent: {
    color: colors.overspent,
  },
  purposeTotalsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  purposeTotalItem: {
    flex: 1,
  },
  purposeTotalLabel: {
    fontSize: 11,
    color: colors.inkMuted,
    marginBottom: 3,
  },
  purposeTotalValue: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.ink,
    fontVariant: ["tabular-nums"],
  },
  purposeTxnList: {
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  purposeTxnEmpty: {
    fontSize: 13,
    color: colors.inkMuted,
    paddingVertical: 8,
  },
});
