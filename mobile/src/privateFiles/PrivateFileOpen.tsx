import { Linking, Text, View } from "react-native";
import { Button } from "../components/Button";
import { useLanguage } from "../i18n";
import { colors, type } from "../theme";
import type { PrivateFileReference } from "../../../shared/privateFileDelivery";
import { usePrivateFile } from "./usePrivateFile";
export function PrivateFileOpen({
  download,
  url,
}: {
  download?: PrivateFileReference | null;
  url?: string | null;
}) {
  const file = usePrivateFile(download),
    { locale } = useLanguage();
  if (!download)
    return url ? (
      <Button
        label={locale === "sw" ? "Fungua faili" : "Open file"}
        onPress={() => void Linking.openURL(url)}
      />
    ) : null;
  return (
    <View style={{ gap: 8 }}>
      <Button
        label={locale === "sw" ? "Fungua faili" : "Open file"}
        loading={file.busy}
        disabled={file.busy}
        onPress={() => void file.preview()}
      />
      {file.error ? (
        <Text
          accessibilityRole="alert"
          style={{
            fontFamily: type.regular,
            fontSize: 14,
            lineHeight: 22,
            color: colors.burgundy,
          }}
        >
          {file.error}
        </Text>
      ) : null}
    </View>
  );
}
