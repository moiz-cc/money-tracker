import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { Plus, X } from "lucide-react-native";
import React, { useCallback, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button } from "../components/Button";
import { Screen } from "../components/Screen";
import { TextField } from "../components/TextField";
import { useAuth } from "../context/AuthContext";
import { getApiErrorMessage, getApiFieldErrors } from "../lib/api";
import { formatDateObject, toDateInputValue } from "../lib/format";
import { purposesApi, transactionsApi } from "../lib/endpoints";
import { colors, purposePalette } from "../theme/colors";
import { Purpose, TransactionType } from "../types";

export default function AddEntryScreen() {
  const { user } = useAuth();
  const currencySymbol = user?.currencySymbol ?? "$";
  const params = useLocalSearchParams<{ purposeId?: string }>();

  const [type, setType] = useState<TransactionType>("IN");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [recipient, setRecipient] = useState("");
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [purposes, setPurposes] = useState<Purpose[]>([]);
  const [purposeId, setPurposeId] = useState<string | undefined>(params.purposeId);
  const [creatingPurpose, setCreatingPurpose] = useState(false);
  const [newPurposeName, setNewPurposeName] = useState("");

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingPurposes, setLoadingPurposes] = useState(true);

  const loadPurposes = useCallback(async () => {
    setLoadingPurposes(true);
    try {
      const list = await purposesApi.list();
      setPurposes(list);
      setPurposeId((current) => current ?? params.purposeId ?? list[0]?.id);
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    } finally {
      setLoadingPurposes(false);
    }
  }, [params.purposeId]);

  useEffect(() => {
    loadPurposes();
  }, [loadPurposes]);

  const onCreatePurpose = async () => {
    if (!newPurposeName.trim()) return;
    try {
      const color = purposePalette[purposes.length % purposePalette.length];
      const created = await purposesApi.create(newPurposeName.trim(), color);
      setPurposes((prev) => [...prev, created]);
      setPurposeId(created.id);
      setNewPurposeName("");
      setCreatingPurpose(false);
    } catch (err) {
      setFormError(getApiErrorMessage(err));
    }
  };

  const onSubmit = async () => {
    setFormError(null);
    setFieldErrors({});

    const parsedAmount = Number(amount);
    const errors: Record<string, string> = {};
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      errors.amount = "Enter an amount greater than 0";
    }
    if (!purposeId) {
      errors.purposeId = "Choose a purpose";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setLoading(true);
    try {
      await transactionsApi.create({
        purposeId: purposeId as string,
        type,
        amount: parsedAmount,
        note: note.trim() || null,
        recipient: recipient.trim() || null,
        date: toDateInputValue(date),
      });
      router.back();
    } catch (err) {
      const fields = getApiFieldErrors(err);
      if (Object.keys(fields).length > 0) {
        setFieldErrors(fields);
      } else {
        setFormError(getApiErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={["top", "bottom"]}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.topBar}>
          <Text style={styles.title}>Add entry</Text>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.closeBtn}>
            <X size={22} color={colors.ink} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.toggleRow}>
            <Pressable
              style={[styles.toggleBtn, type === "IN" && styles.toggleBtnActiveIn]}
              onPress={() => setType("IN")}
            >
              <Text style={[styles.toggleText, type === "IN" && styles.toggleTextActive]}>
                Received
              </Text>
            </Pressable>
            <Pressable
              style={[styles.toggleBtn, type === "OUT" && styles.toggleBtnActiveOut]}
              onPress={() => setType("OUT")}
            >
              <Text style={[styles.toggleText, type === "OUT" && styles.toggleTextActive]}>
                Sent out
              </Text>
            </Pressable>
          </View>

          <TextField
            label={`Amount (${currencySymbol})`}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            error={fieldErrors.amount}
          />

          <Text style={styles.label}>Purpose</Text>
          {loadingPurposes ? (
            <Text style={styles.helperText}>Loading purposes…</Text>
          ) : (
            <View style={styles.purposeWrap}>
              {purposes.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setPurposeId(p.id)}
                  style={[
                    styles.purposeChip,
                    purposeId === p.id && { backgroundColor: p.color, borderColor: p.color },
                  ]}
                >
                  <Text
                    style={[
                      styles.purposeChipText,
                      purposeId === p.id && styles.purposeChipTextActive,
                    ]}
                  >
                    {p.name}
                  </Text>
                </Pressable>
              ))}
              <Pressable style={styles.newPurposeChip} onPress={() => setCreatingPurpose(true)}>
                <Plus size={14} color={colors.forestGreen} />
                <Text style={styles.newPurposeChipText}>New purpose</Text>
              </Pressable>
            </View>
          )}
          {fieldErrors.purposeId ? <Text style={styles.error}>{fieldErrors.purposeId}</Text> : null}

          {creatingPurpose ? (
            <View style={styles.newPurposeRow}>
              <TextField
                label="New purpose name"
                value={newPurposeName}
                onChangeText={setNewPurposeName}
                placeholder="e.g. Rent"
                autoFocus
                style={styles.newPurposeInput}
              />
              <View style={styles.newPurposeActions}>
                <Button label="Add" onPress={onCreatePurpose} style={styles.newPurposeAddBtn} />
                <Button
                  label="Cancel"
                  variant="ghost"
                  onPress={() => {
                    setCreatingPurpose(false);
                    setNewPurposeName("");
                  }}
                />
              </View>
            </View>
          ) : null}

          <TextField
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            placeholder={type === "IN" ? "e.g. Term 2 school fees" : "e.g. Paid tuition"}
          />

          <TextField
            label={type === "IN" ? "Received from (optional)" : "Sent to (optional)"}
            value={recipient}
            onChangeText={setRecipient}
            placeholder={type === "IN" ? "Who gave you this money?" : "Who did you send it to?"}
          />

          <Text style={styles.label}>Date</Text>
          <Pressable style={styles.dateField} onPress={() => setShowDatePicker(true)}>
            <Text style={styles.dateFieldText}>{formatDateObject(date)}</Text>
          </Pressable>

          {showDatePicker ? (
            <View>
              <DateTimePicker
                value={date}
                mode="date"
                maximumDate={new Date()}
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(event, selectedDate) => {
                  if (Platform.OS === "android") setShowDatePicker(false);
                  if (event.type === "dismissed") return;
                  if (selectedDate) setDate(selectedDate);
                }}
              />
              {Platform.OS === "ios" ? (
                <Button label="Done" variant="ghost" onPress={() => setShowDatePicker(false)} />
              ) : null}
            </View>
          ) : null}

          {formError ? <Text style={styles.formError}>{formError}</Text> : null}

          <Button
            label={type === "IN" ? "Save received entry" : "Save sent entry"}
            onPress={onSubmit}
            loading={loading}
            style={styles.submit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.ink,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  toggleRow: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  toggleBtn: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  toggleBtnActiveIn: {
    backgroundColor: colors.forestGreen,
  },
  toggleBtnActiveOut: {
    backgroundColor: colors.sent,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.inkMuted,
  },
  toggleTextActive: {
    color: colors.white,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.inkMuted,
    marginBottom: 8,
  },
  helperText: {
    fontSize: 13,
    color: colors.inkMuted,
    marginBottom: 16,
  },
  purposeWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 4,
  },
  purposeChip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 8,
    marginBottom: 8,
    minHeight: 44,
    justifyContent: "center",
  },
  purposeChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.ink,
  },
  purposeChipTextActive: {
    color: colors.white,
  },
  newPurposeChip: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.forestGreen,
    borderStyle: "dashed",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
    minHeight: 44,
  },
  newPurposeChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.forestGreen,
    marginLeft: 6,
  },
  newPurposeRow: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  newPurposeInput: {
    marginBottom: 0,
  },
  newPurposeActions: {
    flexDirection: "row",
    marginTop: 8,
  },
  newPurposeAddBtn: {
    marginRight: 12,
    minWidth: 100,
  },
  error: {
    color: colors.sent,
    fontSize: 12,
    marginBottom: 12,
  },
  dateField: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    justifyContent: "center",
    backgroundColor: colors.white,
    marginBottom: 16,
  },
  dateFieldText: {
    fontSize: 16,
    color: colors.ink,
  },
  formError: {
    color: colors.sent,
    fontSize: 13,
    marginBottom: 12,
    textAlign: "center",
  },
  submit: {
    marginTop: 8,
  },
});
