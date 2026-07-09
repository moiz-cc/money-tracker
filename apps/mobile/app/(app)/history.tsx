import { router, useFocusEffect } from "expo-router";
import { History as HistoryIcon } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingView } from "../../components/LoadingView";
import { Screen } from "../../components/Screen";
import { TransactionRow } from "../../components/TransactionRow";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../lib/api";
import { purposesApi, transactionsApi } from "../../lib/endpoints";
import { colors } from "../../theme/colors";
import { Purpose, Transaction, TransactionType } from "../../types";

type FilterType = "ALL" | TransactionType;

export default function HistoryScreen() {
  const { user } = useAuth();
  const currencySymbol = user?.currencySymbol ?? "$";

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [purposes, setPurposes] = useState<Purpose[]>([]);
  const [typeFilter, setTypeFilter] = useState<FilterType>("ALL");
  const [purposeFilter, setPurposeFilter] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const [txns, purposeList] = await Promise.all([
          transactionsApi.list({
            type: typeFilter === "ALL" ? undefined : typeFilter,
            purposeId: purposeFilter ?? undefined,
          }),
          purposesApi.list(),
        ]);
        setTransactions(txns);
        setPurposes(purposeList);
        // The filtered purpose may have been deleted (from its detail
        // screen) since we last fetched — fall back to "all purposes"
        // instead of silently showing an empty list forever.
        if (purposeFilter && !purposeList.some((p) => p.id === purposeFilter)) {
          setPurposeFilter(null);
        }
      } catch (err) {
        setError(getApiErrorMessage(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [typeFilter, purposeFilter]
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onDelete = (transaction: Transaction) => {
    Alert.alert("Delete this entry?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await transactionsApi.remove(transaction.id);
            setTransactions((prev) => prev.filter((t) => t.id !== transaction.id));
          } catch (err) {
            Alert.alert("Couldn't delete", getApiErrorMessage(err));
          }
        },
      },
    ]);
  };

  return (
    <Screen edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>History</Text>
      </View>

      <View style={styles.filterRow}>
        {(["ALL", "IN", "OUT"] as FilterType[]).map((f) => (
          <Pressable
            key={f}
            onPress={() => setTypeFilter(f)}
            style={[styles.filterChip, typeFilter === f && styles.filterChipActive]}
          >
            <Text style={[styles.filterChipText, typeFilter === f && styles.filterChipTextActive]}>
              {f === "ALL" ? "All" : f === "IN" ? "Received" : "Sent"}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.purposeFilterScroll}
        contentContainerStyle={styles.purposeFilterContent}
      >
        <Pressable
          onPress={() => setPurposeFilter(null)}
          style={[styles.purposeChip, purposeFilter === null && styles.purposeChipActive]}
        >
          <Text style={[styles.purposeChipText, purposeFilter === null && styles.purposeChipTextActive]}>
            All purposes
          </Text>
        </Pressable>
        {purposes.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => setPurposeFilter(p.id)}
            style={[
              styles.purposeChip,
              purposeFilter === p.id && { backgroundColor: p.color, borderColor: p.color },
            ]}
          >
            <Text
              style={[styles.purposeChipText, purposeFilter === p.id && styles.purposeChipTextActive]}
            >
              {p.name}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.forestGreen} />
          }
          renderItem={({ item }) => (
            <View style={styles.rowWrap}>
              <TransactionRow
                transaction={item}
                currencySymbol={currencySymbol}
                showPurpose
                onPress={() => router.push(`/transaction/${item.id}`)}
                onLongPress={() => onDelete(item)}
              />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={<HistoryIcon size={36} color={colors.inkMuted} />}
              title="No transactions found"
              subtitle="Try a different filter, or add your first entry."
            />
          }
          contentContainerStyle={styles.listContent}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.ink,
  },
  filterRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    marginTop: 12,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: "center",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  filterChipActive: {
    backgroundColor: colors.forestGreen,
    borderColor: colors.forestGreen,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
  },
  filterChipTextActive: {
    color: colors.white,
  },
  purposeFilterScroll: {
    marginTop: 12,
    maxHeight: 52,
  },
  purposeFilterContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  purposeChip: {
    paddingHorizontal: 14,
    minHeight: 36,
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    marginRight: 8,
  },
  purposeChipActive: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  purposeChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.ink,
  },
  purposeChipTextActive: {
    color: colors.white,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  rowWrap: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});
