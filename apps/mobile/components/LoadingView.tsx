import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { colors } from "../theme/colors";

export function LoadingView() {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator size="large" color={colors.forestGreen} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
