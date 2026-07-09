import { router } from "expo-router";
import { useFocusEffect } from "expo-router";
import { Plus, WalletCards } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import {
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
import { PurposeCard } from "../../components/PurposeCard";
import { Screen } from "../../components/Screen";
import { TransactionRow } from "../../components/TransactionRow";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../lib/api";
import { formatMoney } from "../../lib/format";
import { purposesApi, summaryApi, transactionsApi } from "../../lib/endpoints";
import { colors } from "../../theme/colors";
import { Purpose, Summary, Transaction } from "../../types";

export default function HomeScreen() {
  const { user } = useAuth();
  const currencySymbol = user?.currencySymbol ?? "$";

  const [summary, setSummary] = useState<Summary | null>(null);
  const [purposes, setPurposes] = useState<Purpose[]>([]);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [summaryRes, purposesRes, transactionsRes] = await Promise.all([
        summaryApi.get(),
        purposesApi.list(),
        transactionsApi.list(),
      ]);
      setSummary(summaryRes);
      setPurposes(purposesRes);
      setRecent(transactionsRes.slice(0, 8));
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (loading) {
    return (
      <Screen edges={["top"]}>
        <LoadingView />
      </Screen>
    );
  }

  if (error && !summary) {
    return (
      <Screen edges={["top"]}>
        <ErrorState message={error} onRetry={() => load()} />
      </Screen>
    );
  }

  return (
    <Screen edges={["top"]}>
      <FlatList
        data={recent}
        keyExtractor={(item) => item.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.forestGreen} />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <Text style={styles.headerLabel}>In my keeping</Text>
              <Text style={styles.headerBalance}>
                {formatMoney(summary?.balance ?? 0, currencySymbol)}
              </Text>
              <View style={styles.headerRow}>
                <View style={styles.headerStat}>
                  <Text style={styles.headerStatLabel}>Received</Text>
                  <Text style={[styles.headerStatValue, { color: colors.receivedSoft }]}>
                    {formatMoney(summary?.totalReceived ?? 0, currencySymbol)}
                  </Text>
                </View>
                <View style={styles.headerStat}>
                  <Text style={styles.headerStatLabel}>Sent</Text>
                  <Text style={[styles.headerStatValue, { color: colors.sentSoft }]}>
                    {formatMoney(summary?.totalSent ?? 0, currencySymbol)}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.purposesSection}>
              <Text style={styles.sectionTitle}>Purposes</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.purposesScroll}
              >
                {purposes.map((purpose) => (
                  <PurposeCard
                    key={purpose.id}
                    purpose={purpose}
                    currencySymbol={currencySymbol}
                    onPress={() => router.push(`/purpose/${purpose.id}`)}
                  />
                ))}
              </ScrollView>
            </View>

            <View style={styles.recentHeaderRow}>
              <Text style={styles.sectionTitle}>Recent activity</Text>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.rowWrap}>
            <TransactionRow
              transaction={item}
              currencySymbol={currencySymbol}
              showPurpose
              onPress={() => router.push(`/transaction/${item.id}`)}
            />
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<WalletCards size={36} color={colors.inkMuted} />}
            title="No activity yet"
            subtitle="Log money you receive or send out to get started."
          />
        }
        contentContainerStyle={styles.listContent}
      />

      <Pressable style={styles.fab} onPress={() => router.push("/add-entry")}>
        <Plus color={colors.white} size={26} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: 100,
  },
  header: {
    backgroundColor: colors.forestGreen,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerLabel: {
    color: colors.receivedSoft,
    fontSize: 14,
    fontWeight: "600",
  },
  headerBalance: {
    color: colors.white,
    fontSize: 40,
    fontWeight: "800",
    marginTop: 4,
    fontVariant: ["tabular-nums"],
  },
  headerRow: {
    flexDirection: "row",
    marginTop: 20,
  },
  headerStat: {
    marginRight: 32,
  },
  headerStatLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    marginBottom: 2,
  },
  headerStatValue: {
    fontSize: 18,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  purposesSection: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.ink,
    marginBottom: 12,
    marginHorizontal: 20,
  },
  purposesScroll: {
    paddingHorizontal: 20,
  },
  recentHeaderRow: {
    marginTop: 24,
  },
  rowWrap: {
    paddingHorizontal: 20,
  },
  fab: {
    position: "absolute",
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.forestGreen,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});
