import { useCallback, useState, useEffect } from "react";
import { useFocusEffect } from "expo-router";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { AppState, Text, View } from "react-native";
import type { PrivateFileReference } from "../../../shared/privateFileDelivery";
import { usePrivateFile } from "./usePrivateFile";
import { Button } from "../components/Button";
import { colors, type } from "../theme";
export function PrivateVoiceNote({
  download,
  durationMs,
  sw,
}: {
  download: PrivateFileReference;
  durationMs: number;
  sw: boolean;
}) {
  const file = usePrivateFile(download),
    player = useAudioPlayer(file.uri),
    status = useAudioPlayerStatus(player);
  const [playbackError, setPlaybackError] = useState("");
  useEffect(() => setPlaybackError(""), [file.uri]);
  useFocusEffect(
    useCallback(() => {
      const listener = AppState.addEventListener("change", (state) => {
        if (state !== "active")
          try {
            player.pause();
          } catch {}
      });
      return () => {
        listener.remove();
        try {
          player.pause();
        } catch {}
      };
    }, [player]),
  );
  return (
    <View style={{ gap: 8 }}>
      <Button
        variant="secondary"
        disabled={file.busy}
        loading={file.busy}
        label={
          !file.uri
            ? sw
              ? "Fungua ujumbe wa sauti"
              : "Open voice note"
            : status.playing
              ? sw
                ? "Sitisha sauti"
                : "Pause voice note"
              : sw
                ? "Cheza ujumbe wa sauti"
                : "Play voice note"
        }
        onPress={() => {
          if (!file.uri) void file.load();
          else
            try {
              if (status.playing) player.pause();
              else player.play();
            } catch {
              setPlaybackError(
                sw
                  ? "Imeshindikana kucheza sauti. Jaribu tena."
                  : "Could not play this voice note. Try again.",
              );
            }
        }}
      />
      <Text
        style={{
          fontFamily: type.regular,
          fontSize: 12,
          color: colors.inkMuted,
        }}
      >
        {Math.max(1, Math.round(durationMs / 1000))}s
      </Text>
      {file.error || playbackError ? (
        <Text
          accessibilityRole="alert"
          style={{
            fontFamily: type.regular,
            fontSize: 14,
            lineHeight: 22,
            color: colors.burgundy,
          }}
        >
          {file.error || playbackError}
        </Text>
      ) : null}
    </View>
  );
}
