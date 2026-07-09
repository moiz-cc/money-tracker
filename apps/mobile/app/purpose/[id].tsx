import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { ArrowLeft, Check, Pencil, Plus, Trash2, X } from "lucide-react-native";
import React, { useCallback, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Button } from "../../components/Button";
import { EmptyState } from "../../components/EmptyState";
import { ErrorState } from "../../components/ErrorState";
import { LoadingView } from "../../components/LoadingView";
import { ProgressBar } from "../../components/ProgressBar";
import { Screen } from "../../components/Screen";
import { TextField } from "../../components/TextField";
import { TransactionRow } from "../../components/TransactionRow";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../lib/api";
import { formatMoney } from "../../lib/format";
import { purposesApi, transactionsApi } from "../../lib/endpoints";
import { colors } from "../../theme/colors";
import { Purpose, Transaction } from "../../types";

export default function PurposeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const currencySymbol = user?.currencySymbol ?? "$";

  const [purpose, setPurpose] = useState<Purpose | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editedName, setEditedName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [purposes, txns] = await Promise.all([
        purposesApi.list(),
        transactionsApi.list({ purposeId: id }),
      ]);
      const found = purposes.find((p) => p.id === id) ?? null;
      setPurpose(found);
      setTransactions(txns);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const startEditing = () => {
    if (!purpose) return;
    setEditedName(purpose.name);
    setEditing(true);
  };

  const saveEdit = async () => {
    if (!purpose || !editedName.trim()) return;
    setSaving(true);
    try {
      const updated = await purposesApi.update(purpose.id, { name: editedName.trim() });
      setPurpose((prev) => (prev ? { ...prev, name: updated.name } : prev));
      setEditing(false);
    } catch (err) {
      Alert.alert("Couldn't rename", getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    if (!purpose) return;
    Alert.alert(
      "Delete purpose?",
      `Transactions in "${purpose.name}" will move to General. This can't be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await purposesApi.remove(purpose.id);
              router.back();
            } catch (err) {
              Alert.alert("Couldn't delete", getApiErrorMessage(err));
            }
          },
        },
      ]
    );
  };

  const confirmDeleteTransaction = (transaction: Transaction) => {
    Alert.alert("Delete this entry?", "This can't be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await transactionsApi.remove(transaction.id);
            setTransactions((prev) => prev.filter((t) => t.id !== transaction.id));
            load();
          } catch (err) {
            Alert.alert("Couldn't delete", getApiErrorMessage(err));
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <Screen edges={["top"]}>
        <LoadingView />
      </Screen>
    );
  }

  if (error || !purpose) {
    return (
      <Screen edges={["top"]}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <ArrowLeft size={22} color={colors.ink} />
          </Pressable>
        </View>
        <ErrorState message={error ?? "Purpose not found"} onRetry={load} />
      </Screen>
    );
  }

  return (
    <Screen edges={["top"]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <ArrowLeft size={22} color={colors.ink} />
        </Pressable>
        {!purpose.isDefault ? (
          <Pressable onPress={confirmDelete} hitSlop={12}>
            <Trash2 size={20} color={colors.sent} />
          </Pressable>
        ) : (
          <View style={{ width: 20 }} />
        )}
      </View>

      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View>
            <View style={styles.titleRow}>
              <View style={[styles.dot, { backgroundColor: purpose.color }]} />
              {editing ? (
                <View style={styles.editRow}>
                  <TextField
                    label=""
                    value={editedName}
                    onChangeText={setEditedName}
                    autoFocus
                    style={styles.editInput}
                  />
                  <Pressable onPress={saveEdit} disabled={saving} hitSlop={10} style={styles.editIconBtn}>
                    <Check size={20} color={colors.forestGreen} />
                  </Pressable>
                  <Pressable onPress={() => setEditing(false)} hitSlop={10} style={styles.editIconBtn}>
                    <X size={20} color={colors.inkMuted} />
                  </Pressable>
                </View>
              ) : (
                <View style={styles.editRow}>
                  <Text style={styles.title}>{purpose.name}</Text>
                  {!purpose.isDefault ? (
                    <Pressable onPress={startEditing} hitSlop={10} style={styles.editIconBtn}>
                      <Pencil size={16} color={colors.inkMuted} />
                    </Pressable>
                  ) : null}
                </View>
              )}
            </View>

            <View style={styles.summaryCard}>
              <Text
                style={[
                  styles.remaining,
                  purpose.isOverspent ? styles.remainingOver : styles.remainingOk,
                ]}
              >
                {formatMoney(purpose.remaining, currencySymbol)}
              </Text>
              <Text style={styles.remainingLabel}>
                {purpose.isOverspent ? "over budget" : "remaining"}
              </Text>
              <ProgressBar received={purpose.received} sent={purpose.sent} color={purpose.color} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryText}>
                  Received {formatMoney(purpose.received, currencySymbol)}
                </Text>
                <Text style={styles.summaryText}>Sent {formatMoney(purpose.sent, currencySymbol)}</Text>
              </View>
            </View>

            <View style={styles.addRow}>
              <Button
                label="Add entry to this purpose"
                variant="secondary"
                onPress={() => router.push({ pathname: "/add-entry", params: { purposeId: purpose.id } })}
              />
            </View>

            <Text style={styles.sectionTitle}>Transactions</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.rowWrap}>
            <TransactionRow
              transaction={item}
              currencySymbol={currencySymbol}
              onPress={() => router.push(`/transaction/${item.id}`)}
              onLongPress={() => confirmDeleteTransaction(item)}
            />
          </View>
        )}
        ListEmptyComponent={
          <EmptyState
            icon={<Plus size={32} color={colors.inkMuted} />}
            title="No transactions yet"
            subtitle="Entries for this purpose will show up here."
          />
        }
        contentContainerStyle={styles.listContent}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  listContent: {
    paddingBottom: 40,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.ink,
  },
  editRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  editInput: {
    flex: 1,
    minHeight: 40,
    marginBottom: 0,
  },
  editIconBtn: {
    marginLeft: 10,
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  summaryCard: {
    marginHorizontal: 20,
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  remaining: {
    fontSize: 30,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  remainingOk: {
    color: colors.ink,
  },
  remainingOver: {
    color: colors.overspent,
  },
  remainingLabel: {
    fontSize: 13,
    color: colors.inkMuted,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  summaryText: {
    fontSize: 13,
    color: colors.inkMuted,
    fontVariant: ["tabular-nums"],
  },
  addRow: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.ink,
    marginHorizontal: 20,
    marginBottom: 8,
  },
  rowWrap: {
    paddingHorizontal: 20,
  },
});
