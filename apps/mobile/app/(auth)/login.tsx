import { Link, router } from "expo-router";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button } from "../../components/Button";
import { Screen } from "../../components/Screen";
import { TextField } from "../../components/TextField";
import { useAuth } from "../../context/AuthContext";
import { getApiErrorMessage, getApiFieldErrors } from "../../lib/api";
import { colors } from "../../theme/colors";

export default function LoginScreen() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async () => {
    setFormError(null);
    setFieldErrors({});

    if (!email.trim() || !password) {
      setFieldErrors({
        ...(!email.trim() ? { email: "Email is required" } : {}),
        ...(!password ? { password: "Password is required" } : {}),
      });
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace("/");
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
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.brand}>Money Tracker</Text>
          <Text style={styles.tagline}>Every rupee she trusts you with, tracked with care.</Text>

          <View style={styles.form}>
            <Text style={styles.heading}>Welcome back</Text>

            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder="you@example.com"
              error={fieldErrors.email}
            />
            <TextField
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              placeholder="••••••••"
              error={fieldErrors.password}
            />

            {formError ? <Text style={styles.formError}>{formError}</Text> : null}

            <Button label="Log in" onPress={onSubmit} loading={loading} style={styles.submit} />

            <View style={styles.footerRow}>
              <Text style={styles.footerText}>New here? </Text>
              <Link href="/register" replace>
                <Text style={styles.link}>Create an account</Text>
              </Link>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  brand: {
    fontSize: 30,
    fontWeight: "700",
    color: colors.forestGreen,
    textAlign: "center",
  },
  tagline: {
    fontSize: 14,
    color: colors.inkMuted,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 32,
  },
  form: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heading: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.ink,
    marginBottom: 20,
  },
  submit: {
    marginTop: 8,
  },
  formError: {
    color: colors.sent,
    fontSize: 13,
    marginBottom: 12,
    textAlign: "center",
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 18,
  },
  footerText: {
    color: colors.inkMuted,
    fontSize: 14,
  },
  link: {
    color: colors.forestGreen,
    fontSize: 14,
    fontWeight: "700",
  },
});
