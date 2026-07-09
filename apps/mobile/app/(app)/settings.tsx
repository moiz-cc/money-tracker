import { router } from "expo-router";
import { LogOut } from "lucide-react-native";
import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { TextField } from "../../components/TextField";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage } from "../../lib/api";
import { meApi } from "../../lib/endpoints";
import { colors } from "../../theme/colors";

const CURRENCY_OPTIONS = ["$", "€", "£", "₹", "₨", "₦", "¥", "R"];

export default function SettingsScreen() {
  const { user, logout, updateUser } = useAuth();

  const [name, setName] = useState(user?.name ?? "");
  const [currencySymbol, setCurrencySymbol] = useState(user?.currencySymbol ?? "$");
  const [savingName, setSavingName] = useState(false);
  const [savingCurrency, setSavingCurrency] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameChanged = name.trim() !== "" && name.trim() !== user?.name;

  const saveName = async () => {
    if (!nameChanged) return;
    setError(null);
    setSavingName(true);
    try {
      const updated = await meApi.update({ name: name.trim() });
      updateUser({ name: updated.name });
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  const selectCurrency = async (symbol: string) => {
    if (symbol === currencySymbol) return;
    setError(null);
    setCurrencySymbol(symbol);
    setSavingCurrency(true);
    try {
      const updated = await meApi.update({ currencySymbol: symbol });
      updateUser({ currencySymbol: updated.currencySymbol });
    } catch (err) {
      setError(getApiErrorMessage(err));
      setCurrencySymbol(user?.currencySymbol ?? "$");
    } finally {
      setSavingCurrency(false);
    }
  };

  const onLogout = () => {
    Alert.alert("Log out?", "You can log back in anytime.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: async () => {
          await logout();
          router.replace("/login");
        },
      },
    ]);
  };

  return (
    <Screen edges={["top"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headerTitle}>Settings</Text>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Your name</Text>
          <TextField label="" value={name} onChangeText={setName} placeholder="Your name" />
          <Button
            label="Save name"
            onPress={saveName}
            loading={savingName}
            disabled={!nameChanged}
            variant="secondary"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Currency symbol</Text>
          <View style={styles.currencyRow}>
            {CURRENCY_OPTIONS.map((symbol) => (
              <Pressable
                key={symbol}
                onPress={() => selectCurrency(symbol)}
                disabled={savingCurrency}
                style={[styles.currencyChip, currencySymbol === symbol && styles.currencyChipActive]}
              >
                <Text
                  style={[
                    styles.currencyChipText,
                    currencySymbol === symbol && styles.currencyChipTextActive,
                  ]}
                >
                  {symbol}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Account</Text>
          <Text style={styles.emailText}>{user?.email}</Text>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable style={styles.logoutRow} onPress={onLogout}>
          <LogOut size={18} color={colors.sent} />
          <Text style={styles.logoutText}>Log out</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.ink,
    marginTop: 8,
    marginBottom: 20,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.inkMuted,
    marginBottom: 10,
  },
  currencyRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  currencyChip: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.paper,
  },
  currencyChipActive: {
    backgroundColor: colors.forestGreen,
    borderColor: colors.forestGreen,
  },
  currencyChipText: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.ink,
  },
  currencyChipTextActive: {
    color: colors.white,
  },
  emailText: {
    fontSize: 15,
    color: colors.ink,
  },
  error: {
    color: colors.sent,
    fontSize: 13,
    textAlign: "center",
    marginBottom: 12,
  },
  logoutRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginTop: 8,
  },
  logoutText: {
    color: colors.sent,
    fontSize: 15,
    fontWeight: "700",
    marginLeft: 8,
  },
});
