import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useLanguage } from "../i18n";
import { colors, radius, spacing, type } from "../theme";

export function AuthField(props: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "email-address" | "number-pad" | "phone-pad";
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  maxLength?: number;
  oneTimeCode?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const { locale } = useLanguage();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <View style={styles.inputFrame}>{props.icon ? <Ionicons name={props.icon} size={21} color={colors.inkMuted} /> : null}<TextInput
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor={colors.inkMuted}
        secureTextEntry={props.secureTextEntry && !visible}
        keyboardType={props.keyboardType}
        autoCapitalize={props.autoCapitalize}
        autoCorrect={false}
        maxLength={props.maxLength}
        textContentType={props.oneTimeCode ? "oneTimeCode" : undefined}
        accessibilityLabel={props.label}
        style={styles.input}
      />{props.secureTextEntry ? <Pressable accessibilityRole="button" accessibilityLabel={locale === "sw" ? (visible ? "Ficha neno la siri" : "Onyesha neno la siri") : (visible ? "Hide password" : "Show password")} onPress={() => setVisible((value) => !value)} style={styles.eyeButton}><Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={22} color={colors.inkMuted} /></Pressable> : null}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { fontFamily: type.bold, color: colors.ink, fontSize: 16 },
  inputFrame: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: spacing.md },
  input: { flex: 1, minHeight: 56, fontFamily: type.regular, color: colors.ink, fontSize: 16 },
  eyeButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
